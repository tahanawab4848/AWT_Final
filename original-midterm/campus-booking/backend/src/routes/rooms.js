const router = require('express').Router();
const { pool } = require('../db');
const cache = require('../cache');
const config = require('../config');
const { authenticate, requireRole } = require('../auth');
const { HttpError } = require('../errors');
const wrap = require('../wrap');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fmt = (r) => ({ roomId: r.room_id, roomName: r.room_name, location: r.location, capacity: r.capacity,
  facilities: r.facilities, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at });
const checkId = (id) => { if (!UUID_RE.test(id)) throw new HttpError(404, 'NOT_FOUND', 'Room not found.'); };

function validateRoom(b, partial = false) {
  const out = {};
  if (!partial || b.roomName !== undefined) {
    if (typeof b.roomName !== 'string' || !b.roomName.trim()) throw new HttpError(400, 'INVALID_INPUT', 'roomName is required.');
    out.room_name = b.roomName.trim();
  }
  if (!partial || b.location !== undefined) {
    if (typeof b.location !== 'string' || !b.location.trim()) throw new HttpError(400, 'INVALID_INPUT', 'location is required.');
    out.location = b.location.trim();
  }
  if (!partial || b.capacity !== undefined) {
    if (!Number.isInteger(b.capacity) || b.capacity < 1) throw new HttpError(400, 'INVALID_INPUT', 'capacity must be a positive integer.');
    out.capacity = b.capacity;
  }
  if (b.facilities !== undefined) {
    if (!Array.isArray(b.facilities)) throw new HttpError(400, 'INVALID_INPUT', 'facilities must be an array.');
    out.facilities = JSON.stringify(b.facilities);
  }
  if (b.status !== undefined) {
    if (!['AVAILABLE', 'MAINTENANCE'].includes(b.status)) throw new HttpError(400, 'INVALID_INPUT', 'status must be AVAILABLE or MAINTENANCE.');
    out.status = b.status;
  }
  return out;
}

router.use(authenticate);

// GET /rooms  - catalog (cache-aside, 10 min)
router.get('/', wrap(async (req, res) => {
  const { value, hit } = await cache.remember(cache.keys.roomsAll, config.ttl.rooms, async () => {
    const { rows } = await pool.query('SELECT * FROM study_rooms ORDER BY room_name');
    return rows.map(fmt);
  });
  res.set('X-Cache', hit ? 'HIT' : 'MISS').json(value);
}));

// GET /rooms/:id
router.get('/:id', wrap(async (req, res) => {
  checkId(req.params.id);
  const { value, hit } = await cache.remember(cache.keys.room(req.params.id), config.ttl.room, async () => {
    const { rows } = await pool.query('SELECT * FROM study_rooms WHERE room_id = $1', [req.params.id]);
    return rows[0] ? fmt(rows[0]) : null;
  });
  if (!value) throw new HttpError(404, 'NOT_FOUND', 'Room not found.');
  res.set('X-Cache', hit ? 'HIT' : 'MISS').json(value);
}));

// GET /rooms/:id/availability?date=YYYY-MM-DD  - booked slots for the day (short TTL cache, 30s)
router.get('/:id/availability', wrap(async (req, res) => {
  checkId(req.params.id);
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) throw new HttpError(400, 'INVALID_INPUT', 'date must be YYYY-MM-DD.');
  const { value, hit } = await cache.remember(cache.keys.availability(req.params.id, date), config.ttl.availability, async () => {
    const room = await pool.query('SELECT room_id, status FROM study_rooms WHERE room_id = $1', [req.params.id]);
    if (!room.rows[0]) return null;
    const { rows } = await pool.query(
      `SELECT start_time, end_time, status FROM bookings
       WHERE room_id = $1 AND status IN ('PENDING','APPROVED')
         AND tstzrange(start_time, end_time, '[)') && tstzrange($2::date::timestamptz, ($2::date + 1)::timestamptz, '[)')
       ORDER BY start_time`, [req.params.id, date]);
    return { roomId: req.params.id, date, roomStatus: room.rows[0].status,
      bookedSlots: rows.map((r) => ({ startTime: r.start_time, endTime: r.end_time, status: r.status })) };
  });
  if (!value) throw new HttpError(404, 'NOT_FOUND', 'Room not found.');
  res.set('X-Cache', hit ? 'HIT' : 'MISS').json(value);
}));

// POST /rooms (Staff/Admin)
router.post('/', requireRole('STAFF', 'ADMIN'), wrap(async (req, res) => {
  const d = validateRoom(req.body || {});
  try {
    const { rows } = await pool.query(
      `INSERT INTO study_rooms (room_name, location, capacity, facilities, status) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [d.room_name, d.location, d.capacity, d.facilities || '[]', d.status || 'AVAILABLE']);
    await cache.del(cache.keys.roomsAll);
    res.status(201).json(fmt(rows[0]));
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'ROOM_EXISTS', 'A room with this name already exists.');
    throw e;
  }
}));

// PUT /rooms/:id (Staff/Admin)
router.put('/:id', requireRole('STAFF', 'ADMIN'), wrap(async (req, res) => {
  checkId(req.params.id);
  const d = validateRoom(req.body || {}, true);
  const cols = Object.keys(d);
  if (!cols.length) throw new HttpError(400, 'INVALID_INPUT', 'No updatable fields supplied.');
  const sets = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
  const { rows } = await pool.query(`UPDATE study_rooms SET ${sets}, updated_at = now() WHERE room_id = $1 RETURNING *`,
    [req.params.id, ...cols.map((c) => d[c])]).catch((e) => {
      if (e.code === '23505') throw new HttpError(409, 'ROOM_EXISTS', 'A room with this name already exists.');
      throw e;
    });
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Room not found.');
  await cache.del(cache.keys.roomsAll, cache.keys.room(req.params.id));
  await cache.delPrefix(cache.keys.availabilityPrefix(req.params.id));
  res.json(fmt(rows[0]));
}));

// DELETE /rooms/:id (Staff/Admin) - refused while active bookings exist
router.delete('/:id', requireRole('STAFF', 'ADMIN'), wrap(async (req, res) => {
  checkId(req.params.id);
  const active = await pool.query(
    `SELECT 1 FROM bookings WHERE room_id = $1 AND status IN ('PENDING','APPROVED') AND end_time > now() LIMIT 1`, [req.params.id]);
  if (active.rowCount) throw new HttpError(409, 'ROOM_HAS_ACTIVE_BOOKINGS', 'Cannot delete a room that has upcoming active bookings. Cancel them or set the room to MAINTENANCE.');
  try {
    const { rowCount } = await pool.query('DELETE FROM study_rooms WHERE room_id = $1', [req.params.id]);
    if (!rowCount) throw new HttpError(404, 'NOT_FOUND', 'Room not found.');
  } catch (e) {
    if (e.code === '23503') throw new HttpError(409, 'ROOM_HAS_HISTORY', 'Room has booking history; set it to MAINTENANCE instead.');
    throw e;
  }
  await cache.del(cache.keys.roomsAll, cache.keys.room(req.params.id));
  await cache.delPrefix(cache.keys.availabilityPrefix(req.params.id));
  res.status(204).end();
}));

module.exports = router;
