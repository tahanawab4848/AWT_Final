const http = require('http');
const config = require('./config');
const { createApp } = require('./app');
const { migrate, seed } = require('./seed');
const events = require('./events');
const cache = require('./cache');
const { pool } = require('./db');

async function retry(fn, label, tries = 30) {
  for (let i = 1; i <= tries; i++) {
    try { return await fn(); } catch (e) {
      console.log(`[${label}] not ready (${e.message}); retry ${i}/${tries}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(`${label} unavailable`);
}

async function start() {
  await retry(migrate, 'postgres');
  if (config.seed) await seed();
  await retry(events.initBroker, 'rabbitmq');
  const server = http.createServer(createApp());
  events.attachWebSocket(server);
  events.startDispatcher();
  server.listen(config.port, () => console.log(`Campus Booking Service listening on :${config.port}`));

  const shutdown = async () => {
    events.stopDispatcher(); server.close(); await cache.close(); await pool.end(); process.exit(0);
  };
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
  return server;
}
if (require.main === module) start().catch((e) => { console.error(e); process.exit(1); });
module.exports = { start };
