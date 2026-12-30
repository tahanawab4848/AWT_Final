// Cache-aside helper. Uses Redis when REDIS_URL is set, otherwise a tiny in-memory TTL map.
const config = require('./config');
let redis = null;
const mem = new Map();

if (config.redisUrl) {
  const Redis = require('ioredis');
  redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 1, enableOfflineQueue: false });
  redis.on('error', (e) => console.error('redis error', e.message));
}

async function get(key) {
  try {
    if (redis) { const v = await redis.get(key); return v ? JSON.parse(v) : null; }
    const e = mem.get(key);
    if (!e) return null;
    if (e.exp < Date.now()) { mem.delete(key); return null; }
    return e.val;
  } catch { return null; } // cache failure must never break a request
}
async function set(key, val, ttlSeconds) {
  try {
    if (redis) await redis.set(key, JSON.stringify(val), 'EX', ttlSeconds);
    else mem.set(key, { val, exp: Date.now() + ttlSeconds * 1000 });
  } catch { /* ignore */ }
}
async function del(...keys) {
  try {
    if (redis) await redis.del(...keys);
    else keys.forEach((k) => mem.delete(k));
  } catch { /* ignore */ }
}
async function delPrefix(prefix) {
  try {
    if (redis) {
      const stream = redis.scanStream({ match: prefix + '*', count: 100 });
      for await (const keys of stream) if (keys.length) await redis.del(...keys);
    } else {
      for (const k of mem.keys()) if (k.startsWith(prefix)) mem.delete(k);
    }
  } catch { /* ignore */ }
}
// cache-aside: check cache, on miss load from DB and store
async function remember(key, ttl, loader) {
  const hit = await get(key);
  if (hit !== null) return { value: hit, hit: true };
  const value = await loader();
  await set(key, value, ttl);
  return { value, hit: false };
}
async function close() { if (redis) await redis.quit().catch(() => {}); }

const keys = {
  roomsAll: 'rooms:all',
  room: (id) => `room:${id}`,
  availability: (id, date) => `room:${id}:availability:${date}`,
  availabilityPrefix: (id) => `room:${id}:availability:`,
  profile: (id) => `user:${id}:profile`,
};
module.exports = { get, set, del, delPrefix, remember, close, keys };
