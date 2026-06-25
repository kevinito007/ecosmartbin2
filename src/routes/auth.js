// src/routes/auth.js
const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');

const router = express.Router();

// El panel se asigna según el correo: si contiene "ayuntamiento" (o
// variantes habituales), la cuenta es municipal; en cualquier otro caso,
// ciudadana.
function determineRole(email) {
  return /ayuntamiento|ayto|municipal|concejal/i.test(email) ? 'municipal' : 'citizen';
}

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Faltan datos: nombre, correo y contraseña son obligatorios.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();

  const existing = await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [normalizedEmail] });
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
  }

  const role = determineRole(normalizedEmail);
  const hash = await bcrypt.hash(String(password), 10);
  const result = await db.execute({
    sql: 'INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)',
    args: [String(name).trim(), normalizedEmail, hash, role],
  });

  const user = { id: Number(result.lastInsertRowid), name: String(name).trim(), email: normalizedEmail, role };
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Indica correo y contraseña.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();

  const result = await db.execute({ sql: 'SELECT * FROM users WHERE email = ?', args: [normalizedEmail] });
  const row = result.rows[0];
  if (!row) {
    return res.status(401).json({ error: 'No existe ninguna cuenta con ese correo.' });
  }
  const ok = await bcrypt.compare(String(password), row.password_hash);
  if (!ok) {
    return res.status(401).json({ error: 'Contraseña incorrecta.' });
  }

  req.session.userId = row.id;
  res.json({ user: publicUser(row) });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

router.get('/me', async (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const result = await db.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [req.session.userId] });
  const row = result.rows[0];
  if (!row) return res.json({ user: null });
  res.json({ user: publicUser(row) });
});

module.exports = router;
