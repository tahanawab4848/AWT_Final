const jwt = require('jsonwebtoken');
const config = require('./config');
const { HttpError } = require('./errors');

const sign = (u) => jwt.sign({ sub: u.user_id, role: u.role, name: u.name }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
const verify = (t) => jwt.verify(t, config.jwtSecret);

// Authentication middleware -> 401
function authenticate(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'UNAUTHORIZED', 'Missing bearer token.'));
  try {
    const p = verify(token);
    req.user = { id: p.sub, role: p.role, name: p.name };
    next();
  } catch {
    next(new HttpError(401, 'UNAUTHORIZED', 'Invalid or expired token.'));
  }
}

// RBAC middleware -> 403
const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, 'FORBIDDEN', `Role ${req.user.role} is not allowed to perform this operation.`));

const isStaff = (u) => u.role === 'STAFF' || u.role === 'ADMIN';
module.exports = { sign, verify, authenticate, requireRole, isStaff };
