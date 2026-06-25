// src/db.js
// Capa de acceso a datos. Usa @libsql/client, que habla el mismo SQL que
// SQLite pero puede apuntar a una base de datos remota en Turso (la nube)
// en lugar de un archivo local. Si no hay credenciales de Turso en el
// .env, cae a un archivo local (./local.db) solo para poder desarrollar
// y probar sin conexión — para producción/demo real, rellena el .env.
const { createClient } = require('@libsql/client');
const bcrypt = require('bcryptjs');

const usingCloud = Boolean(process.env.TURSO_DATABASE_URL);

const db = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:local.db',
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});

const CATEGORIES = ['organico', 'papel', 'plastico', 'resto'];

async function migrate() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('citizen','municipal')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS deposits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      category TEXT NOT NULL CHECK(category IN ('organico','papel','plastico','resto')),
      kg REAL NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('correcto','incidencia')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS containers (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL CHECK(category IN ('organico','papel','plastico','resto')),
      street TEXT NOT NULL,
      level INTEGER NOT NULL,
      temperature INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const { rows } = await db.execute('SELECT COUNT(*) AS n FROM containers');
  if (Number(rows[0].n) === 0) {
    const seed = [
      ['C-014', 'organico', 'Calle Laurel 8', 88, 34],
      ['C-022', 'papel', 'Calle Portales 21', 54, null],
      ['C-007', 'plastico', 'Glorieta del Espolón', 91, null],
      ['C-031', 'resto', 'Avenida de Colón 47', 62, null],
      ['C-018', 'organico', 'Calle Once de Junio 3', 45, 26],
      ['C-009', 'plastico', 'Calle San Antón 12', 77, null],
      ['C-026', 'papel', 'Calle Vara de Rey 9', 33, null],
      ['C-041', 'resto', 'Avenida de Pío XII 5', 95, null],
      ['C-012', 'organico', 'Calle Portales 2', 69, 31],
      ['C-035', 'plastico', 'Calle Laurel 19', 28, null],
      ['C-019', 'papel', 'Avenida de Colón 11', 81, null],
      ['C-044', 'resto', 'Calle San Antón 30', 58, null],
    ];
    for (const [id, category, street, level, temperature] of seed) {
      await db.execute({
        sql: 'INSERT INTO containers (id, category, street, level, temperature) VALUES (?,?,?,?,?)',
        args: [id, category, street, level, temperature],
      });
    }
  }

  // Cuentas de demostración, solo se crean si todavía no existen.
  const demoAccounts = [
    { name: 'Familia García', email: 'demo@vecino.es', password: 'demo1234', role: 'citizen' },
    { name: 'Ana Pérez', email: 'ana@ayuntamiento.es', password: 'demo1234', role: 'municipal' },
  ];
  for (const acc of demoAccounts) {
    const existing = await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [acc.email] });
    if (existing.rows.length === 0) {
      const hash = await bcrypt.hash(acc.password, 10);
      const res = await db.execute({
        sql: 'INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)',
        args: [acc.name, acc.email, hash, acc.role],
      });
      if (acc.role === 'citizen') {
        await seedCitizenHistory(Number(res.lastInsertRowid));
      }
    }
  }
}

async function seedCitizenHistory(userId) {
  const entries = [
    ['organico', 2.4, 'correcto', -3],
    ['plastico', 1.6, 'correcto', -5],
    ['papel', 3.1, 'correcto', -7],
    ['resto', 0.9, 'incidencia', -9],
    ['organico', 2.8, 'correcto', -11],
    ['plastico', 1.9, 'correcto', -13],
    ['papel', 2.5, 'correcto', -15],
    ['organico', 3.0, 'correcto', -17],
  ];
  for (const [category, kg, status, daysAgo] of entries) {
    await db.execute({
      sql: `INSERT INTO deposits (user_id, category, kg, status, created_at)
            VALUES (?, ?, ?, ?, datetime('now', ?))`,
      args: [userId, category, kg, status, `${daysAgo} days`],
    });
  }
}

module.exports = { db, migrate, CATEGORIES, usingCloud };
