// Event pipeline: outbox table -> dispatcher -> broker (RabbitMQ or in-process) -> WebSocket hub.
const { EventEmitter } = require('events');
const { WebSocketServer } = require('ws');
const config = require('./config');
const { pool } = require('./db');
const { verify } = require('./auth');

const EXCHANGE = 'booking.events';
const bus = new EventEmitter();
let channel = null;

async function initBroker() {
  if (!config.rabbitUrl) { console.log('[broker] RABBITMQ_URL not set - using in-process event bus'); return; }
  const amqp = require('amqplib');
  const conn = await amqp.connect(config.rabbitUrl);
  channel = await conn.createChannel();
  await channel.assertExchange(EXCHANGE, 'fanout', { durable: true });
  const q = await channel.assertQueue('', { exclusive: true });
  await channel.bindQueue(q.queue, EXCHANGE, '');
  channel.consume(q.queue, (m) => { if (m) { bus.emit('event', JSON.parse(m.content.toString())); channel.ack(m); } });
  console.log('[broker] connected to RabbitMQ');
}
function publish(evt) {
  if (channel) channel.publish(EXCHANGE, '', Buffer.from(JSON.stringify(evt)), { persistent: true });
  else bus.emit('event', evt);
}

// Insert an event into the outbox using the SAME client/transaction as the booking change.
async function enqueue(client, type, payload) {
  await client.query('INSERT INTO outbox (event_type, payload) VALUES ($1, $2)', [type, JSON.stringify(payload)]);
}

// Poll outbox; SKIP LOCKED lets multiple instances run safely.
async function dispatchOnce() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT id, event_type, payload, created_at FROM outbox WHERE published_at IS NULL ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED');
    for (const r of rows) {
      publish({ event: r.event_type, eventId: `evt-${r.id}`, timestamp: r.created_at.toISOString(), ...r.payload });
      await client.query('UPDATE outbox SET published_at = now() WHERE id = $1', [r.id]);
    }
    await client.query('COMMIT');
    return rows.length;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[outbox] dispatch error', e.message);
    return 0;
  } finally { client.release(); }
}
let timer;
const startDispatcher = (ms = 300) => { timer = setInterval(dispatchOnce, ms); timer.unref(); };
const stopDispatcher = () => clearInterval(timer);

// Who receives which event (see Real-Time Event Catalogue).
function audience(evt, client) {
  switch (evt.event) {
    case 'slot-freed': return true;                                   // every connected user
    case 'booking-created': return client.staff || client.userId === evt.userId;
    case 'booking-cancelled': return client.staff || client.userId === evt.userId;
    case 'booking-approved':
    case 'booking-rejected': return client.userId === evt.userId || client.staff;
    default: return false;
  }
}

function attachWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws, req) => {
    try {
      const token = new URL(req.url, 'http://x').searchParams.get('token');
      const p = verify(token);
      ws.meta = { userId: p.sub, staff: p.role === 'STAFF' || p.role === 'ADMIN' };
    } catch { ws.close(4401, 'unauthorized'); return; }
    ws.send(JSON.stringify({ event: 'connected', userId: ws.meta.userId }));
  });
  const onEvent = (evt) => {
    for (const c of wss.clients) if (c.readyState === 1 && c.meta && audience(evt, c.meta)) c.send(JSON.stringify(evt));
  };
  bus.on('event', onEvent);
  return wss;
}

module.exports = { initBroker, enqueue, startDispatcher, stopDispatcher, dispatchOnce, attachWebSocket, bus };
