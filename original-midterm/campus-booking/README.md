# Campus Resource Booking Service - Variant 2: Study Room Booking

Students browse study rooms and request bookings for a time window; staff manage rooms and approve/reject bookings.
Overlapping bookings are rejected with **HTTP 409**; freeing a slot publishes a real-time **`slot-freed`** event.

**Stack:** React (CDN, no build step) - Node.js/Express - PostgreSQL - Redis - JWT - WebSockets - RabbitMQ - Docker

## Quick start (Docker)
```bash
docker compose up --build
# open http://localhost:3000
```
Demo accounts (seeded on first start):

| Role    | Email               | Password       |
|---------|---------------------|----------------|
| Student | student@cui.edu.pk  | Student@12345  |
| Staff   | staff@cui.edu.pk    | Staff@12345    |
| Admin   | admin@cui.edu.pk    | Admin@12345    |

Set `JWT_SECRET` in the environment for anything beyond a demo.

## Run without Docker
Needs PostgreSQL 13+ (with `btree_gist`). Redis and RabbitMQ are optional: without them the app falls back to an in-memory cache and an in-process event bus.
```bash
createdb booking   # user/password booking/booking, or set DATABASE_URL
cd backend && npm install
DATABASE_URL=postgres://booking:booking@localhost:5432/booking npm start
```
Optional env vars: `REDIS_URL`, `RABBITMQ_URL`, `JWT_SECRET`, `PORT`, `MAX_BOOKING_HOURS` (default 4).

## Tests
```bash
cd backend
DATABASE_URL=postgres://booking:booking@localhost:5432/booking REDIS_URL=redis://localhost:6379 npm test
```
**Warning:** the tests TRUNCATE the users/rooms/bookings tables - use a throwaway database.
They cover auth, RBAC, validation, 409 conflicts, adjacent slots, an 8-way concurrent booking race, ownership rules,
`slot-freed` delivery over WebSocket, staff pagination/approve/reject, and caching (HIT/MISS and invalidation).

## API summary (`/api/v1`)
| Method | Endpoint | Access |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | public (register creates STUDENT) |
| GET | `/auth/me` | any |
| GET | `/rooms`, `/rooms/:id`, `/rooms/:id/availability?date=YYYY-MM-DD` | any |
| POST / PUT / DELETE | `/rooms`, `/rooms/:id` | Staff, Admin |
| POST | `/bookings` | Student, Admin |
| GET | `/bookings/me`, `/bookings/:id` | owner (staff can read any) |
| PATCH | `/bookings/:id/cancel` | owner, Staff, Admin |
| GET | `/staff/bookings`, `/staff/rooms/:id/bookings` (`page`, `limit`, `status`) | Staff, Admin |
| PATCH | `/staff/bookings/:id/approve`, `/reject` | Staff, Admin |

WebSocket: `ws://host/ws?token=<JWT>` receives `slot-freed`, `booking-created`, `booking-approved`, `booking-rejected`, `booking-cancelled`.

## Design notes
- **Conflicts are decided by PostgreSQL**, via an `EXCLUDE USING gist` constraint on `(room_id, tstzrange(start,end,'[)'))` for PENDING/APPROVED rows, so concurrent requests cannot both succeed. Redis is never consulted for conflict decisions.
- **Transactional outbox:** each booking change writes its event row in the same transaction; a dispatcher publishes outbox rows to RabbitMQ, and a consumer fans them out to WebSocket clients.
- **Cache-aside (Redis):** room list/details 10 min, availability 30 s (invalidated on booking changes), profile 5 min. Cache failures never break a request.
- **Assumptions** (not specified in the assignment): new bookings start `PENDING` and need staff approval; rejection also frees the slot; staff cannot create bookings; max booking length is 4 hours; a room with upcoming active bookings cannot be deleted.
