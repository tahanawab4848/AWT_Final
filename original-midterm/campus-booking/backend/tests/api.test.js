// Integration test: needs PostgreSQL (DATABASE_URL). Redis optional (REDIS_URL).
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const WebSocket = require('ws');

process.env.SEED = 'true';
const { createApp } = require('../src/app');
const { migrate, seed } = require('../src/seed');
const events = require('../src/events');
const { pool } = require('../src/db');
const cache = require('../src/cache');

let server, base, tokens = {}, room;
const call = async (method, path, token, body) => {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) : null };
};
const login = async (email, password) => (await call('POST', '/api/v1/auth/login', null, { email, password })).body.token;
const at = (h, m) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + 3); d.setUTCHours(h, m, 0, 0); return d.toISOString(); };

before(async () => {
  await migrate();
  await pool.query('TRUNCATE outbox, bookings, study_rooms, users RESTART IDENTITY CASCADE');
  await seed();
  await events.initBroker();
  server = http.createServer(createApp());
  events.attachWebSocket(server);
  events.startDispatcher(100);
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
  tokens.student = await login('student@cui.edu.pk', 'Student@12345');
  tokens.staff = await login('staff@cui.edu.pk', 'Staff@12345');
  tokens.admin = await login('admin@cui.edu.pk', 'Admin@12345');
  tokens.student2 = await login('student1@cui.edu.pk', 'pass1234');
  room = (await call('GET', '/api/v1/rooms', tokens.student)).body.find((r) => r.roomName === 'SR-101');
});
after(async () => { events.stopDispatcher(); server.close(); await cache.close(); await pool.end(); });

test('401 without token, 400 on bad login', async () => {
  assert.equal((await call('GET', '/api/v1/rooms')).status, 401);
  assert.equal((await call('POST', '/api/v1/auth/login', null, { email: 'x@y.com', password: 'bad' })).status, 401);
});

test('RBAC: student cannot create rooms; staff can', async () => {
  const body = { roomName: 'SR-TEST', location: 'Library, Floor 3', capacity: 5, facilities: ['tv'] };
  assert.equal((await call('POST', '/api/v1/rooms', tokens.student, body)).status, 403);
  assert.equal((await call('POST', '/api/v1/rooms', tokens.staff, body)).status, 201);
  assert.equal((await call('POST', '/api/v1/rooms', tokens.staff, body)).status, 409);
});

test('RBAC: staff cannot create bookings, student cannot use staff endpoints', async () => {
  assert.equal((await call('POST', '/api/v1/bookings', tokens.staff, { roomId: room.roomId, startTime: at(10, 0), endTime: at(11, 0) })).status, 403);
  assert.equal((await call('GET', '/api/v1/staff/bookings', tokens.student)).status, 403);
});

test('validation: end before start, past start, over max duration -> 422', async () => {
  assert.equal((await call('POST', '/api/v1/bookings', tokens.student, { roomId: room.roomId, startTime: at(11, 0), endTime: at(10, 0) })).status, 422);
  assert.equal((await call('POST', '/api/v1/bookings', tokens.student, { roomId: room.roomId, startTime: '2020-01-01T10:00:00Z', endTime: '2020-01-01T11:00:00Z' })).status, 422);
  assert.equal((await call('POST', '/api/v1/bookings', tokens.student, { roomId: room.roomId, startTime: at(8, 0), endTime: at(14, 0) })).status, 422);
});

test('overlap -> 409 BOOKING_CONFLICT; adjacent slot allowed; cancel frees slot and emits slot-freed over WebSocket', async () => {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/ws?token=${tokens.student}`);
  const received = [];
  ws.on('message', (m) => received.push(JSON.parse(m)));
  await new Promise((r) => ws.on('open', r));

  const a = await call('POST', '/api/v1/bookings', tokens.student, { roomId: room.roomId, startTime: at(10, 0), endTime: at(11, 0) });
  assert.equal(a.status, 201); assert.equal(a.body.status, 'PENDING');

  const b = await call('POST', '/api/v1/bookings', tokens.student2, { roomId: room.roomId, startTime: at(10, 30), endTime: at(11, 30) });
  assert.equal(b.status, 409); assert.equal(b.body.error, 'BOOKING_CONFLICT');
  assert.equal(b.body.message, 'Time slot overlaps another booking.');

  const adj = await call('POST', '/api/v1/bookings', tokens.student2, { roomId: room.roomId, startTime: at(11, 0), endTime: at(12, 0) });
  assert.equal(adj.status, 201, '11-12 must not conflict with 10-11');

  // cancel -> slot-freed
  const c = await call('PATCH', `/api/v1/bookings/${a.body.bookingId}/cancel`, tokens.student);
  assert.equal(c.status, 200); assert.equal(c.body.status, 'CANCELLED');
  await new Promise((r) => setTimeout(r, 600));
  const freed = received.find((e) => e.event === 'slot-freed');
  assert.ok(freed, 'slot-freed event must be received'); assert.equal(freed.bookingId, a.body.bookingId);
  assert.equal(freed.roomId, room.roomId);
  ws.close();

  // the freed slot can now be re-booked by someone else
  const again = await call('POST', '/api/v1/bookings', tokens.student2, { roomId: room.roomId, startTime: at(10, 30), endTime: at(11, 0) });
  assert.equal(again.status, 201);
  // cancelling twice is an invalid state
  assert.equal((await call('PATCH', `/api/v1/bookings/${a.body.bookingId}/cancel`, tokens.student)).status, 409);
});

test('concurrent identical requests: exactly one wins (DB constraint)', async () => {
  const payload = { roomId: room.roomId, startTime: at(15, 0), endTime: at(16, 0) };
  const results = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/api/v1/bookings', tokens.student, payload)));
  const codes = results.map((r) => r.status).sort();
  assert.equal(codes.filter((c) => c === 201).length, 1);
  assert.equal(codes.filter((c) => c === 409).length, 7);
});

test('ownership: another student cannot read or cancel my booking', async () => {
  const reg = await call('POST', '/api/v1/auth/register', null, { name: 'Other', email: 'other@cui.edu.pk', password: 'Other@12345' });
  assert.equal(reg.status, 201);
  const mine = await call('POST', '/api/v1/bookings', tokens.student, { roomId: room.roomId, startTime: at(17, 0), endTime: at(18, 0) });
  assert.equal((await call('GET', `/api/v1/bookings/${mine.body.bookingId}`, reg.body.token)).status, 404);
  assert.equal((await call('PATCH', `/api/v1/bookings/${mine.body.bookingId}/cancel`, reg.body.token)).status, 404);
  assert.equal((await call('GET', `/api/v1/bookings/${mine.body.bookingId}`, tokens.student)).status, 200);
});

test('staff: paginated listing, approve and reject', async () => {
  const list = await call('GET', '/api/v1/staff/bookings?page=1&limit=2', tokens.staff);
  assert.equal(list.status, 200); assert.equal(list.body.data.length, 2);
  assert.ok(list.body.pagination.total >= 3); assert.equal(list.body.pagination.limit, 2);
  const byRoom = await call('GET', `/api/v1/staff/rooms/${room.roomId}/bookings?status=PENDING`, tokens.staff);
  assert.equal(byRoom.status, 200);
  const pend = byRoom.body.data;
  assert.ok(pend.length >= 2);
  const ap = await call('PATCH', `/api/v1/staff/bookings/${pend[0].bookingId}/approve`, tokens.staff);
  assert.equal(ap.body.status, 'APPROVED');
  assert.equal((await call('PATCH', `/api/v1/staff/bookings/${pend[0].bookingId}/approve`, tokens.staff)).status, 409);
  const rj = await call('PATCH', `/api/v1/staff/bookings/${pend[1].bookingId}/reject`, tokens.staff);
  assert.equal(rj.body.status, 'REJECTED');
});

test('caching: room list MISS then HIT; availability cached and invalidated by booking', async () => {
  await cache.del('rooms:all');
  assert.equal((await call('GET', '/api/v1/rooms', tokens.student)).headers.get('x-cache'), 'MISS');
  assert.equal((await call('GET', '/api/v1/rooms', tokens.student)).headers.get('x-cache'), 'HIT');
  const day = at(9, 0).slice(0, 10);
  const av1 = await call('GET', `/api/v1/rooms/${room.roomId}/availability?date=${day}`, tokens.student);
  assert.equal((await call('GET', `/api/v1/rooms/${room.roomId}/availability?date=${day}`, tokens.student)).headers.get('x-cache'), 'HIT');
  await call('POST', '/api/v1/bookings', tokens.student, { roomId: room.roomId, startTime: at(19, 0), endTime: at(20, 0) });
  const av2 = await call('GET', `/api/v1/rooms/${room.roomId}/availability?date=${day}`, tokens.student);
  assert.equal(av2.headers.get('x-cache'), 'MISS');
  assert.equal(av2.body.bookedSlots.length, av1.body.bookedSlots.length + 1);
});

test('room delete blocked while active bookings exist; unknown ids -> 404', async () => {
  assert.equal((await call('DELETE', `/api/v1/rooms/${room.roomId}`, tokens.staff)).status, 409);
  assert.equal((await call('GET', '/api/v1/rooms/not-a-uuid', tokens.staff)).status, 404);
  assert.equal((await call('GET', '/api/v1/nope', tokens.staff)).status, 404);
});
