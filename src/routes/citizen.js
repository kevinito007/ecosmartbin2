// src/routes/citizen.js
const express = require('express');
const { db, CATEGORIES } = require('../db');
const { requireRole } = require('../middleware');

const router = express.Router();
router.use(async (req, res, next) => (await requireRole('citizen'))(req, res, next));

function buildQr(seedStr) {
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) % 100000;
  function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  const cells = [];
  for (let i = 0; i < 49; i++) {
    const corner = i < 10 || i > 38 || i % 7 === 0 || i % 7 === 6;
    const on = corner ? ((i % 7 < 3 && i < 22) || rnd() > 0.5) : rnd() > 0.42;
    cells.push(on);
  }
  return cells;
}

router.get('/summary', async (req, res) => {
  const { rows } = await db.execute({
    sql: 'SELECT category, kg, status, created_at FROM deposits WHERE user_id = ? ORDER BY created_at DESC, id DESC',
    args: [req.user.id],
  });

  const totals = { organico: 0, papel: 0, plastico: 0, resto: 0 };
  let correctos = 0;
  for (const r of rows) {
    totals[r.category] += Number(r.kg);
    if (r.status === 'correcto') correctos += 1;
  }
  const totalKg = CATEGORIES.reduce((a, c) => a + totals[c], 0);
  const pct = rows.length ? Math.round((correctos / rows.length) * 100) : 100;
  const incidencias = rows.length - correctos;
  const base = 42;
  const descuento = Math.max(0, (pct - 60) * 0.35);
  const tasa = Math.max(18, base - descuento);

  res.json({
    user: { id: req.user.id, name: req.user.name, email: req.user.email },
    totals,
    totalKg,
    pct,
    incidencias,
    tasa,
    descuentoPct: descuento > 0 ? Math.round((descuento / base) * 100) : 0,
    qr: buildQr(req.user.email),
    history: rows.map((r) => ({ fecha: r.created_at, categoria: r.category, kg: Number(r.kg), estado: r.status })),
  });
});

router.post('/deposit', async (req, res) => {
  const cat = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
  const kg = Math.round((Math.random() * 2.6 + 0.5) * 10) / 10;
  const correcto = Math.random() > 0.16;
  const status = correcto ? 'correcto' : 'incidencia';

  await db.execute({
    sql: 'INSERT INTO deposits (user_id, category, kg, status) VALUES (?,?,?,?)',
    args: [req.user.id, cat, kg, status],
  });

  // Lo que un vecino deposita también alimenta el contenedor real de su
  // calle más cercana de esa categoría: sube su nivel, igual que pasaría
  // en la calle. Así el panel municipal refleja la actividad ciudadana.
  const containers = await db.execute({ sql: 'SELECT id, level FROM containers WHERE category = ? ORDER BY level DESC LIMIT 1', args: [cat] });
  if (containers.rows[0]) {
    const newLevel = Math.min(99, Number(containers.rows[0].level) + Math.round(kg));
    await db.execute({ sql: "UPDATE containers SET level = ?, updated_at = datetime('now') WHERE id = ?", args: [newLevel, containers.rows[0].id] });
  }

  res.json({ categoria: cat, kg, estado: status });
});

module.exports = router;
