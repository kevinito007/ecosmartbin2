// src/middleware.js
const { db } = require('./db');

async function requireRole(role) {
  return async function (req, res, next) {
    if (!req.session.userId) {
      return res.status(401).json({ error: 'Tienes que iniciar sesión.' });
    }
    const result = await db.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [req.session.userId] });
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Tu sesión ya no es válida, inicia sesión de nuevo.' });
    }
    if (user.role !== role) {
      return res.status(403).json({ error: 'No tienes acceso a este panel.' });
    }
    req.user = user;
    next();
  };
}

module.exports = { requireRole };
