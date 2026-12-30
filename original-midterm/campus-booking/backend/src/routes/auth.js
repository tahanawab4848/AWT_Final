const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const cache = require('../cache');
const config = require('../config');
const { sign, authenticate } = require('../auth');
const { HttpError } = require('../errors');
const wrap = require('../wrap');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Public self-registration always creates a STUDENT. Staff/Admin are provisioned by seed/admin.
router.post('/register', wrap(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !EMAIL_RE.test(email || '') || typeof password !== 'string' || password.length < 8)
    throw new HttpError(400, 'INVALID_INPUT', 'name, a valid email and a password of at least 8 characters are required.');
  const hash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, lower($2), $3, 'STUDENT') RETURNING user_id, name, email, role`,
      [name.trim(), email, hash]);
    res.status(201).json({ user: rows[0], token: sign(rows[0]) });
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    throw e;
  }
}));

router.post('/login', wrap(async (req, res) => {
  const { username, email: suppliedEmail, password } = req.body || {};
  const email = typeof username === 'string' ? (username.includes('@') ? username : username.toLowerCase()+'@cui.edu.pk') : suppliedEmail;
  if (!email || !password) throw new HttpError(400, 'INVALID_INPUT', 'email and password are required.');
  const { rows } = await pool.query('SELECT * FROM users WHERE email = lower($1)', [email]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash))) throw new HttpError(401, 'UNAUTHORIZED', 'Invalid email or password.');
  const accessToken=sign(u);
  res.json({ token:accessToken, accessToken, user: { id:u.user_id, user_id: u.user_id, name: u.name, email: u.email, role: username ? u.role.toLowerCase() : u.role } });
}));

router.get('/me', authenticate, wrap(async (req, res) => {
  const { value } = await cache.remember(cache.keys.profile(req.user.id), config.ttl.profile, async () => {
    const { rows } = await pool.query('SELECT user_id, name, email, role, created_at FROM users WHERE user_id = $1', [req.user.id]);
    return rows[0] || null;
  });
  if (!value) throw new HttpError(401, 'UNAUTHORIZED', 'User no longer exists.');
  res.json(value);
}));

module.exports = router;
