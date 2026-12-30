const router = require('express').Router();
const { pool, withTx } = require('../db');
const cache = require('../cache');
const config = require('../config');
const events = require('../events');
const { authenticate, requireRole, isStaff } = require('../auth');
const { HttpError } = require('../errors');
const wrap = require('../wrap');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fmt = (r) => ({ bookingId: r.booking_id, userId: r.user_id, roomId: r.room_id,
  startTime: r.start_time, endTime: r.end_time, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
  ...(r.room_name ? { roomName: r.room_name } : {}), ...(r.user_name ? { userName: r.user_name } : {}) });
const checkId = (id) => { if (!UUID_RE.test(id)) throw new HttpError(404, 'NOT_FOUND', 'Booking not found.'); };

function parsePaging(q) {
  const page = Math.max(1, parseInt(q.page || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit || '10', 10) || 10));
  return { page, limit, offset: (page - 1) * limit };
}
const paged = (rows, total, { page, limit }) => ({ data: rows, meta: { page, limit, total, totalPages: Math.ceil(total / limit) }, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
const eventPayload = (b) => ({ bookingId: b.booking_id, roomId: b.room_id, userId: b.user_id,
  startTime: b.start_time.toISOString(), endTime: b.end_time.toISOString(), status: b.status });

// Invalidate affected room availability (keep DB as truth; cache only an accelerator)
const bust = (roomId) => cache.delPrefix(cache.keys.availabilityPrefix(roomId));

// Shared transition used by cancel / reject: frees the slot and emits events in the same tx.
async function releaseBooking(id, newStatus, actor, extraEvents) {
  const result = await withTx(async (c) => {
    const { rows } = await c.query('SELECT * FROM bookings WHERE booking_id = $1 FOR UPDATE', [id]);
    const b = rows[0];
    if (!b) throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
    if (!isStaff(actor) && b.user_id !== actor.id) throw new HttpError(404, 'NOT_FOUND', 'Booking not found.'); // ownership rule, no existence leak
    if (!['PENDING', 'APPROVED'].includes(b.status)) throw new HttpError(409, 'INVALID_STATE', `Booking is already ${b.status}.`);
    const upd = await c.query('UPDATE bookings SET status = $2, updated_at = now() WHERE booking_id = $1 RETURNING *', [id, newStatus]);
    const nb = upd.rows[0];
    for (const ev of extraEvents) await events.enqueue(c, ev, eventPayload(nb));
    await events.enqueue(c, 'slot-freed', eventPayload(nb));   // required live event
    return nb;
  });
  await bust(result.room_id);
  return result;
}

router.use(authenticate);

// POST /bookings  (Student, Admin)
router.post('/', requireRole('STUDENT'), wrap(async (req, res) => {
  const { roomId, startTime, endTime } = req.body || {};
  if (!roomId || !UUID_RE.test(roomId)) throw new HttpError(422, 'INVALID_INPUT', 'roomId must be a valid room id.');
  const s = new Date(startTime), e = new Date(endTime);
  if (!startTime || !endTime || isNaN(s) || isNaN(e)) throw new HttpError(422, 'INVALID_INPUT', 'startTime and endTime must be valid ISO-8601 timestamps.');
  if (e <= s) throw new HttpError(422, 'INVALID_INPUT', 'endTime must be later than startTime.');
  if (s <= new Date()) throw new HttpError(422, 'INVALID_INPUT', 'startTime must be in the future.');
  if ((e - s) / 3600000 > config.maxBookingHours) throw new HttpError(422, 'INVALID_INPUT', `A booking cannot exceed ${config.maxBookingHours} hours.`);

  try {
    const booking = await withTx(async (c) => {
      const room = await c.query('SELECT status FROM study_rooms WHERE room_id = $1', [roomId]);
      if (!room.rows[0]) throw new HttpError(422, 'INVALID_INPUT', 'Select an existing room.');
      if (room.rows[0].status !== 'AVAILABLE') throw new HttpError(409, 'ROOM_UNAVAILABLE', 'Room is under maintenance.');
      // The exclusion constraint rejects overlaps atomically (SQLSTATE 23P01) even under concurrency.
      const { rows } = await c.query(
        `INSERT INTO bookings (user_id, room_id, start_time, end_time, status) VALUES ($1,$2,$3,$4,'PENDING') RETURNING *`,
        [req.user.id, roomId, s.toISOString(), e.toISOString()]);
      await events.enqueue(c, 'booking-created', eventPayload(rows[0]));
      return rows[0];
    });
    await bust(roomId);
    res.status(201).json(fmt(booking));
  } catch (err) {
    if (err.code === '23P01') {
      throw new HttpError(409, 'BOOKING_CONFLICT', 'Time slot overlaps another booking.',
        { roomId, requestedStartTime: startTime, requestedEndTime: endTime });
    }
    throw err;
  }
}));

// GET /bookings/me
router.get(['/me','/mine'], wrap(async (req, res) => {
  if(req.path==='/mine' && req.user.role!=='STUDENT') throw new HttpError(403,'FORBIDDEN','Student account required.');
  const p = parsePaging(req.path==='/mine'?{...req.query,limit:req.query.limit||'100'}:req.query);
  const total = (await pool.query('SELECT count(*)::int n FROM bookings WHERE user_id = $1', [req.user.id])).rows[0].n;
  const { rows } = await pool.query(
    `SELECT b.*, r.room_name FROM bookings b JOIN study_rooms r USING (room_id)
     WHERE b.user_id = $1 ORDER BY b.start_time DESC LIMIT $2 OFFSET $3`, [req.user.id, p.limit, p.offset]);
  res.json(paged(rows.map(fmt), total, p));
}));

// GET /bookings/:id  (owner or staff)
router.get('/:id', wrap(async (req, res) => {
  checkId(req.params.id);
  const { rows } = await pool.query(
    `SELECT b.*, r.room_name FROM bookings b JOIN study_rooms r USING (room_id)
     WHERE b.booking_id = $1 AND ($3 OR b.user_id = $2)`, [req.params.id, req.user.id, isStaff(req.user)]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
  res.json(fmt(rows[0]));
}));

// PATCH /bookings/:id/cancel  (owner or staff) -> publishes slot-freed
router.patch('/:id/cancel', wrap(async (req, res) => {
  checkId(req.params.id);
  const b = await releaseBooking(req.params.id, 'CANCELLED', req.user, ['booking-cancelled']);
  res.json(fmt(b));
}));

// Exam contract: staff only, transactional forward status change.
router.patch('/:id/status', requireRole('STAFF'), wrap(async (req,res)=>{
  checkId(req.params.id); const status=String(req.body?.status||'').toUpperCase();
  if(!['APPROVED','REJECTED','CANCELLED'].includes(status)) throw new HttpError(422,'INVALID_INPUT','Invalid booking status.');
  const updated=await withTx(async c=>{
    const {rows}=await c.query('SELECT * FROM bookings WHERE booking_id=$1 FOR UPDATE',[req.params.id]); const b=rows[0];
    if(!b)throw new HttpError(404,'NOT_FOUND','Booking not found.');
    if(!((b.status==='PENDING'&&['APPROVED','REJECTED','CANCELLED'].includes(status))||(b.status==='APPROVED'&&status==='CANCELLED')))throw new HttpError(409,'INVALID_STATE','Only forward status changes are allowed.');
    const result=(await c.query('UPDATE bookings SET status=$2,updated_at=now() WHERE booking_id=$1 RETURNING *',[req.params.id,status])).rows[0];
    await events.enqueue(c,'booking-'+status.toLowerCase(),eventPayload(result));if(status!=='APPROVED')await events.enqueue(c,'slot-freed',eventPayload(result));return result;
  }); await bust(updated.room_id);res.json(fmt(updated));
}));

// ---- Staff endpoints (mounted at /staff) ----
const staff = require('express').Router();
staff.use(authenticate, requireRole('STAFF', 'ADMIN'));

async function listBookings(req, res, roomId) {
  const p = parsePaging(req.query);
  const where = []; const args = [];
  if (roomId) { args.push(roomId); where.push(`b.room_id = $${args.length}`); }
  if (req.query.status) {
    if (!['PENDING', 'APPROVED', 'CANCELLED', 'REJECTED'].includes(req.query.status)) throw new HttpError(400, 'INVALID_INPUT', 'Invalid status filter.');
    args.push(req.query.status); where.push(`b.status = $${args.length}`);
  }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const total = (await pool.query(`SELECT count(*)::int n FROM bookings b ${w}`, args)).rows[0].n;
  const { rows } = await pool.query(
    `SELECT b.*, r.room_name, u.name AS user_name FROM bookings b
     JOIN study_rooms r USING (room_id) JOIN users u ON u.user_id = b.user_id ${w}
     ORDER BY b.start_time DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, p.limit, p.offset]);
  res.json(paged(rows.map(fmt), total, p));
}
staff.get('/bookings', wrap((req, res) => listBookings(req, res, null)));
staff.get('/rooms/:id/bookings', wrap((req, res) => {
  if (!UUID_RE.test(req.params.id)) throw new HttpError(404, 'NOT_FOUND', 'Room not found.');
  return listBookings(req, res, req.params.id);
}));

staff.patch('/bookings/:id/approve', wrap(async (req, res) => {
  checkId(req.params.id);
  const nb = await withTx(async (c) => {
    const { rows } = await c.query('SELECT * FROM bookings WHERE booking_id = $1 FOR UPDATE', [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
    if (rows[0].status !== 'PENDING') throw new HttpError(409, 'INVALID_STATE', `Only PENDING bookings can be approved (current: ${rows[0].status}).`);
    const u = await c.query(`UPDATE bookings SET status = 'APPROVED', updated_at = now() WHERE booking_id = $1 RETURNING *`, [req.params.id]);
    await events.enqueue(c, 'booking-approved', eventPayload(u.rows[0]));
    return u.rows[0];
  });
  await bust(nb.room_id);
  res.json(fmt(nb));
}));

staff.patch('/bookings/:id/reject', wrap(async (req, res) => {
  checkId(req.params.id);
  // Only pending bookings can be rejected; releaseBooking also frees the slot.
  const cur = await pool.query('SELECT status FROM bookings WHERE booking_id = $1', [req.params.id]);
  if (!cur.rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
  if (cur.rows[0].status !== 'PENDING') throw new HttpError(409, 'INVALID_STATE', `Only PENDING bookings can be rejected (current: ${cur.rows[0].status}).`);
  const b = await releaseBooking(req.params.id, 'REJECTED', req.user, ['booking-rejected']);
  res.json(fmt(b));
}));

module.exports = { router, staff };
