module.exports = {
  port: parseInt(process.env.PORT || '3000', 10),
  databaseUrl: process.env.DATABASE_URL || 'postgres://booking:booking@localhost:5432/booking',
  redisUrl: process.env.REDIS_URL || '',          // empty => in-memory cache fallback
  rabbitUrl: process.env.RABBITMQ_URL || '',      // empty => in-process event bus fallback
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  maxBookingHours: parseInt(process.env.MAX_BOOKING_HOURS || '4', 10),
  ttl: { rooms: 600, room: 600, availability: 30, profile: 300 }, // seconds
  seed: process.env.SEED !== 'false',
};
