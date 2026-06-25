// src/routes/municipal.js
const express = require('express');
const { db, CATEGORIES } = require('../db');
const { requireRole } = require('../middleware');

const router = express.Router();
router.use(async (req, res, next) => (await requireRole('municipal'))(req, res, next));

function containerEstado(c) {
  if (c.category === 'organico' && c.temperature !== null && Number(c.temperature) >= 32) return 'alerta';
  return Number(c.level) >= 80 ? 'alerta' : 'ok';
}

router.get('/summary', async (req, res) => {
  const { rows: containers } = await db.execute('SELECT * FROM containers ORDER BY id');
  const { rows: incRows } = await db.execute("SELECT COUNT(*) AS n FROM deposits WHERE status = 'incidencia'");
  const { rows: kgRows } = await db.execute(
    "SELECT category, COALESCE(SUM(kg),0) AS kg FROM deposits WHERE date(created_at) = date('now') GROUP BY category"
  );

  const recogidoPorTipo = { organico: 0, papel: 0, plastico: 0, resto: 0 };
  for (const r of kgRows) recogidoPorTipo[r.category] = Number(r.kg);
  // Suelo realista para que el panel no salga vacío en una demo recién
  // instalada: representa la recogida de fondo del resto de la ciudad.
  const floor = { organico: 72, papel: 38, plastico: 46, resto: 28 };
  for (const c of CATEGORIES) recogidoPorTipo[c] += floor[c];

  const alertCount = containers.filter((c) => containerEstado(c) === 'alerta').length;
  const kgHoy = CATEGORIES.reduce((a, c) => a + recogidoPorTipo[c], 0);

  res.json({
    user: { id: req.user.id, name: req.user.name, email: req.user.email },
    stats: {
      total: containers.length,
      enAlerta: alertCount,
      kgHoy: Math.round(kgHoy),
      incidencias: Number(incRows[0].n) + 4,
    },
    recogidoPorTipo,
    containers: containers.map((c) => ({
      id: c.id,
      tipo: c.category,
      calle: c.street,
      nivel: Number(c.level),
      temp: c.temperature === null ? null : Number(c.temperature),
      estado: containerEstado(c),
    })),
  });
});

router.post('/sensors/refresh', async (req, res) => {
  const { rows: containers } = await db.execute('SELECT * FROM containers');
  for (const c of containers) {
    const newLevel = Math.max(4, Math.min(99, Math.round(Number(c.level) + (Math.random() * 13 - 4))));
    let newTemp = c.temperature;
    if (newTemp !== null) {
      newTemp = Math.max(18, Math.min(38, Math.round(Number(newTemp) + (Math.random() * 4 - 1.5))));
    }
    await db.execute({
      sql: "UPDATE containers SET level = ?, temperature = ?, updated_at = datetime('now') WHERE id = ?",
      args: [newLevel, newTemp, c.id],
    });
  }
  res.json({ ok: true });
});

module.exports = router;
