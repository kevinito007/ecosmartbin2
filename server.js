// server.js
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const { migrate, usingCloud } = require('./src/db');
const authRoutes = require('./src/routes/auth');
const citizenRoutes = require('./src/routes/citizen');
const municipalRoutes = require('./src/routes/municipal');

const PORT = process.env.PORT || 3000;

async function main() {
  await migrate();

  const app = express();
  app.set('trust proxy', 1); // Render (y la mayoría de hostings) están detrás de un proxy inverso
  app.use(express.json());
  app.use(
    session({
      name: 'ecosmart.sid',
      secret: process.env.SESSION_SECRET || 'cambia-este-secreto-en-produccion',
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 7 },
    })
  );

  app.use('/api/auth', authRoutes);
  app.use('/api/citizen', citizenRoutes);
  app.use('/api/municipal', municipalRoutes);

  app.get('/api/health', (req, res) => res.json({ ok: true, cloud: usingCloud }));

  app.use(express.static(path.join(__dirname, 'public')));
  app.use((req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

  // Manejador de errores: cualquier excepción en una ruta async termina
  // aquí en vez de tirar el proceso o colgar la petición.
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  });

  app.listen(PORT, () => {
    console.log(`EcoSmart Bin escuchando en http://localhost:${PORT}`);
    console.log(usingCloud ? 'Base de datos: Turso (nube) ✅' : 'Base de datos: archivo local (./local.db) — configura .env para usar la nube');
  });
}

main().catch((err) => {
  console.error('No se pudo arrancar el servidor:', err);
  process.exit(1);
});
