# EcoSmart Bin — todo en la nube

Esta guía deja la web entera fuera de tu ordenador: el código vive en
GitHub, se ejecuta en Render, y la base de datos vive en Turso. Una vez
desplegado, la web funciona aunque tengas tu ordenador apagado — solo
necesitas un navegador para montarlo, ningún comando de terminal es
obligatorio.

Son tres pasos. Tardan unos 10–15 minutos en total.

---

## Paso 1 — Base de datos en la nube (Turso)

1. Ve a **https://turso.tech** y crea una cuenta gratis (con GitHub o correo).
2. En el panel, crea una base de datos nueva (botón tipo **"Create Database"**). Ponle un nombre, por ejemplo `ecosmart-bin`.
3. Entra en esa base de datos y busca su sección de conexión (**"Connect"** / **"Credentials"**). Ahí verás:
   - La **URL**, con forma `libsql://ecosmart-bin-tuusuario.turso.io`
   - Un botón para generar un **token** (un texto largo)
4. Copia ambos valores en un sitio temporal (un Bloc de notas), los necesitarás en el paso 3.

*(Si en algún momento prefieres la terminal en vez del panel web, también puedes hacer esto con la CLI de Turso — pero no es necesario.)*

## Paso 2 — Sube el código a GitHub

1. Ve a **https://github.com** y crea una cuenta si no tienes.
2. Crea un repositorio nuevo (público o privado): botón **"New repository"**, ponle un nombre como `ecosmart-bin`, y créalo **vacío** (sin README ni .gitignore, para que no choque con los que ya incluyo).
3. Descomprime el archivo `.zip` que te he dado en tu ordenador.
4. En la página de tu repositorio recién creado, busca el enlace **"uploading an existing file"** (o ve a Add file → Upload files).
5. Arrastra ahí **todo el contenido** de la carpeta descomprimida (los archivos `server.js`, `package.json`, `README.md`, y las carpetas `src/` y `public/` completas). No hace falta subir nada de `node_modules` ni el `.env` — no existen en lo que descomprimiste.
6. Pulsa **"Commit changes"** para confirmar la subida.

## Paso 3 — Despliega en Render

1. Ve a **https://render.com** y crea una cuenta gratis, lo más rápido es entrar con tu cuenta de GitHub (así Render ya tiene acceso a tus repositorios).
2. Pulsa **"New +"** → **"Web Service"**.
3. Elige el repositorio que has subido en el paso 2.
4. Render detecta que es Node.js. Revisa que queden así (si no, escríbelos):
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Bájate hasta **"Environment Variables"** y añade estas tres:

   | Clave | Valor |
   |---|---|
   | `TURSO_DATABASE_URL` | la URL que copiaste de Turso en el paso 1 |
   | `TURSO_AUTH_TOKEN` | el token que copiaste de Turso en el paso 1 |
   | `SESSION_SECRET` | cualquier texto largo y aleatorio (Render suele tener un botón "Generate") |

6. Elige el plan **Free** y pulsa **"Create Web Service"**.
7. Espera 1–2 minutos mientras Render construye y arranca el proyecto. Cuando el estado pase a **"Live"**, tendrás una URL pública como `https://ecosmart-bin.onrender.com`.

Esa URL ya es tu web, funcionando en la nube de extremo a extremo. Las
cuentas de prueba funcionan igual que antes:

| Panel | Correo | Contraseña |
|---|---|---|
| Ciudadano | demo@vecino.es | demo1234 |
| Ayuntamiento | ana@ayuntamiento.es | demo1234 |

---

## Una cosa a tener en cuenta (plan gratuito de Render)

El plan free de Render "duerme" el servicio tras 15 minutos sin
visitas, y la primera visita después tarda entre 30 y 60 segundos en
despertarlo. Para la feria, abre la URL un par de minutos antes de que
llegue el público y se quedará despierta mientras la usáis. Si más
adelante esto resulta molesto, existe un plan de pago (~7 $/mes) que lo
elimina, pero no es necesario para una demostración.

A partir de ahora, cada vez que vuelvas a subir cambios a ese
repositorio de GitHub, Render los despliega solo automáticamente.

---

## Qué es real y qué no

- **Real:** usuarios, contraseñas (con hash bcrypt, nunca en texto
  plano), sesiones con cookie, depósitos e historial, y el estado de los
  12 contenedores — todo persistido en Turso, en la nube.
- **Simulado:** no hay sensores físicos ni hardware LoRa conectado de
  verdad; los botones "Simular depósito" y "Actualizar sensores" generan
  datos de ejemplo y los guardan igual que lo haría un contenedor real
  enviando sus lecturas.

## Cómo se asigna el panel

El rol se decide por el correo, tanto al registrarte como al iniciar
sesión: si contiene "ayuntamiento" (p. ej. ana@ayuntamiento.es) la cuenta
es municipal; cualquier otro correo es ciudadana. La lógica está en
`src/routes/auth.js`, función `determineRole`.

## Estructura del proyecto

```
server.js                 punto de entrada
src/db.js                 conexión a la base de datos + migraciones + datos iniciales
src/middleware.js         comprobación de sesión y rol
src/routes/auth.js        registro, login, logout, sesión actual
src/routes/citizen.js     resumen del panel ciudadano + simular depósito
src/routes/municipal.js   resumen del panel municipal + actualizar sensores
public/index.html         frontend (la misma interfaz, conectada a la API)
```

---

## (Opcional) Probarlo en tu ordenador antes de desplegar

Si en algún momento quieres comprobar algo localmente antes de subirlo:

```
cp .env.example .env
# pega ahí tu TURSO_DATABASE_URL y TURSO_AUTH_TOKEN
npm install
npm start
```

Y abre `http://localhost:3000`. Esto es completamente opcional — el
despliegue en Render no depende de que hagas esto.
