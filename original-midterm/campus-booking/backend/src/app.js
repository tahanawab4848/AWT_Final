const path = require('path');
const express = require('express');
const cors = require('cors');
const { pool } = require('./db');
const { HttpError } = require('./errors');

function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    try { await pool.query('SELECT 1'); res.json({ status: 'ok' }); } catch { res.status(503).json({ status: 'db-unavailable' }); }
  });

  const bookings = require('./routes/bookings');
  app.use('/api/v1/auth', require('./routes/auth'));
  app.use('/api/v1/rooms', require('./routes/rooms'));
  app.use('/api/v1/resources', require('./routes/resources'));
  app.use('/api/v1/bookings', bookings.router);
  app.use('/api/v1/staff', bookings.staff);

  // Frontend (static)
  const web = process.env.FRONTEND_DIR || path.join(__dirname, '..', '..', 'frontend');
  app.use(express.static(web));

  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Endpoint not found.')));

  // Central error handler -> consistent JSON error shape
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.code, message: err.message, ...err.extra });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'INVALID_INPUT', message: 'Malformed JSON body.' });
    console.error(err);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Internal server error.' });
  });
  return app;
}
module.exports = { createApp };
