# Práctica 2 — Full-Stack Application: Jugadores del Racing

## Integrantes y tema

- Pablo Gutiérrez Usamentiaga
- **Tema:** Racing de Santander (el de los laboratorios del bloque I).
- **Recurso:** `jugadores`, la plantilla del club. Cada jugador pertenece a un usuario (su propietario).

Esta práctica **amplía la Práctica 1** conservando su dominio y su recurso: la API pasa de datos en memoria a PostgreSQL, se añaden usuarios con login (JWT) y permisos, y el cliente vanilla se sustituye por un cliente React.

## Dónde está la versión anterior (Práctica 1)

Se trabaja en el mismo repositorio. La entrega de la Práctica 1 es el commit
[`72f1f6ade2de981548eb03f8a4ec7207ee3b9cf4`](https://github.com/pablogutierrezusamentiaga/practica1-jugadores/commit/72f1f6ade2de981548eb03f8a4ec7207ee3b9cf4) (etiqueta `p1-entrega`):

```bash
git checkout p1-entrega        # o: git checkout 72f1f6ade2de981548eb03f8a4ec7207ee3b9cf4
git checkout main              # para volver a la Práctica 2
```

## Requisitos

- Node.js 20.19 o superior (probado con 22 y 24).
- PostgreSQL 14 o superior en local (probado con 16) con el servidor arrancado.

## Arranque desde un clon limpio

```bash
git clone https://github.com/pablogutierrezusamentiaga/practica1-jugadores.git
cd practica1-jugadores
npm install

# 1. Variables de entorno: copia el ejemplo y ajusta DATABASE_URL y JWT_SECRET
cp .env.example .env

# 2. Base de datos: crearla, aplicar las migraciones y cargar los datos iniciales
createdb racing
npm run db:setup

# 3. API en http://localhost:3000
npm start
```

En **otra terminal**, el cliente (Vite, en http://localhost:5173):

```bash
npm run client:install
npm run client:dev
```

En desarrollo, Vite reenvía las peticiones `/api/...` a la API (puerto 3000) quitando el prefijo `/api`. Así el navegador solo habla con un origen y no hace falta CORS. Para otra API distinta: `VITE_PROXY_TARGET=http://host:puerto npm run client:dev`.

Si PostgreSQL pide usuario y contraseña, ponlos en `DATABASE_URL` (`postgresql://usuario:contraseña@localhost:5432/racing`). Con Homebrew en macOS basta `postgresql://tu_usuario_del_sistema@localhost:5432/racing`.

### Credenciales de demostración

| Rol | Correo | Contraseña |
|---|---|---|
| Usuario | `usuario@racing.test` | `Racing2026!` |
| Administrador | `admin@racing.test` | `Admin2026!` |

Los datos iniciales son ficticios: 26 jugadores, 13 de cada uno de estos dos usuarios.

## Variables de entorno

`.env.example` incluye valores de ejemplo. `.env` no se sube a git.

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | Sí | Cadena de conexión a PostgreSQL. |
| `JWT_SECRET` | Sí | Secreto con el que se firman los JWT. |
| `PORT` | No | Puerto de la API (3000 por defecto). |
| `JWT_EXPIRES_IN` | No | Caducidad del token (`2h` por defecto). |

Si falta `DATABASE_URL` o `JWT_SECRET`, la API no arranca y lo indica.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm start` | Arranca la API. |
| `npm run dev` | Arranca la API y la reinicia al cambiar el código. |
| `npm run db:migrate` | Aplica las migraciones pendientes de `db/migrations/`. |
| `npm run db:seed` | Carga los datos iniciales. **Vacía** `users` y `jugadores` antes de cargar. |
| `npm run db:setup` | `db:migrate` y `db:seed`. |
| `npm run client:install` / `client:dev` / `client:build` | Instala, arranca y compila el cliente React. |
| `npm run check:api` | Batería de comprobaciones HTTP de la API (ver [Componente de IA](#componente-de-ia-agéntica)). |

No hay una suite con Jest y Supertest (es opcional). `src/app.js` exporta `createApp(...)` sin arrancar el servidor, que es lo que haría falta para añadirla.

## Estructura

```
db/
  migrations/001_create_users.sql      tabla users
  migrations/002_create_jugadores.sql  tabla jugadores (FK a users)
  migrate.js · seed.js · seed.sql      aplicar migraciones y cargar datos iniciales
  migration-notes.md                   de P1 a PostgreSQL: campos, tipos, datos y capas
src/
  app.js                 createApp({ jugadoresModel, usersModel, jwtSecret }): construye la app
  server.js              lee el entorno, crea el pool de pg y arranca
  models/                acceso a datos con la base de datos inyectada (jugadores y users)
  mappers/               columnas de PostgreSQL <-> nombres del contrato HTTP
  schemas/               esquemas Zod (jugadores, consulta del listado, registro y login)
  middleware/            validate (Zod), auth (JWT y permisos), logger
  controllers/ routes/   lógica HTTP y rutas ligeras
  auth/tokens.js         firmar y verificar JWT
client/                  cliente React (Vite)
AI/                      componente de IA agéntica (agentes, registro y comprobaciones)
```

El controlador no escribe SQL: pide al modelo. Y el modelo no sabe de Express: recibe un objeto con `query(texto, parámetros)` (el `Pool` de `pg`, o un doble de prueba).

## Contrato HTTP

Las respuestas son JSON. Los errores de validación devuelven `400` con `{ "errors": [{ "field", "message" }] }`; el resto de errores, `{ "error": "mensaje" }`. Un error inesperado devuelve `500` con un mensaje genérico, sin trazas.

### Forma del recurso

| Campo | Tipo | Reglas |
|---|---|---|
| `id` | entero | Lo genera PostgreSQL. Si el cliente lo envía, se ignora. Los ids no se reutilizan. |
| `nombre` | texto | Obligatorio. Entre 1 y 60 caracteres (se recortan los espacios). |
| `goles` | entero | Entre 0 y 100. Por defecto, 0. |
| `titular` | booleano | `true` o `false`. Por defecto, `false`. |
| `posicion` | texto de valores cerrados | Obligatorio. `portero`, `defensa`, `centrocampista` o `delantero`. |
| `propietarioId` | entero | Id del usuario propietario. **Solo lectura**: lo fija el servidor con el usuario autenticado y se ignora si el cliente lo envía. |

```json
{ "id": 1, "nombre": "Íñigo Valdés", "goles": 0, "titular": true, "posicion": "portero", "propietarioId": 1 }
```

Los campos desconocidos del cuerpo se descartan y no se guardan.

### Endpoints

| Método | Ruta | Acceso | Respuesta correcta | Errores |
|---|---|---|---|---|
| `POST` | `/auth/register` | Público | `201` con `{ id, email }` | `400` validación, `409` correo duplicado |
| `POST` | `/auth/login` | Público | `200` con `{ token, user: { id, email, role } }` | `401` credenciales no válidas |
| `GET` | `/jugadores` | Público | `200` con `{ page, limit, total, items }` | `400` parámetros inválidos |
| `GET` | `/jugadores/stats` | Público | `200` con el resumen | — |
| `GET` | `/jugadores/:id` | Público | `200` con el jugador | `404` |
| `POST` | `/jugadores` | Token | `201`, jugador creado y cabecera `Location` | `400`, `401` |
| `PUT` | `/jugadores/:id` | Token + propietario o admin | `200` con el jugador sustituido | `400`, `401`, `403`, `404` |
| `PATCH` | `/jugadores/:id` | Token + propietario o admin | `200` con el jugador actualizado | `400`, `401`, `403`, `404` |
| `DELETE` | `/jugadores/:id` | Token + propietario o admin | `204` sin cuerpo | `401`, `403`, `404` |
| `GET` | `/health` | Público | `200` `{ "status": "ok" }` | — |

Cualquier otra ruta responde `404` con `{ "error": "Ruta no encontrada" }`. Un `:id` que no es un entero positivo (`abc`, `0`, `1.5`) responde `404`.

### Autenticación y permisos

- **Registro:** crea siempre usuarios con rol `user` (el rol no se puede elegir). El correo se guarda sin espacios y en minúsculas, y es único. La contraseña (8 a 72 caracteres) se guarda como hash de **bcrypt con coste 10**.
- **Login:** devuelve un JWT (HS256, caduca a las 2 h por defecto) con el id del usuario, su correo y su rol. Responde `401` ante cualquier credencial no válida (correo inexistente, contraseña incorrecta o cuerpo mal formado) con el mismo mensaje, para no revelar qué correos existen.
- **Peticiones autenticadas:** `Authorization: Bearer <token>`. Un token ausente, mal firmado, manipulado o caducado devuelve `401`.
- **Propietario:** se determina siempre a partir de la identidad autenticada (el token), nunca de datos del cuerpo.
- **Quién puede escribir:** un usuario solo edita o borra **sus** jugadores (`403` si intenta modificar uno ajeno). Un administrador puede editar o borrar cualquiera; el propietario original se conserva.
- **Orden de comprobaciones** en `PUT`, `PATCH` y `DELETE`: `401` (sin identidad), luego `404` (no existe), luego `403` (no es tuyo) y por último `400` (cuerpo inválido). Esto mantiene lo de P1 («primero 404, luego 400»).

### Visibilidad de las lecturas

**Las lecturas son públicas**: sin token se pueden consultar el listado, el detalle y las estadísticas, y todos los roles ven **todos** los jugadores. El listado, su `total` y `/stats` usan el mismo alcance (la colección completa), así que sus números siempre cuadran. Lo que cambia por rol es quién puede escribir (ver arriba), no quién puede leer. El cliente muestra los botones de editar y eliminar solo al propietario y al administrador, pero la autorización real la hace siempre la API.

### Listado: `GET /jugadores`

Todos los parámetros son opcionales y combinables. La búsqueda, los filtros, la ordenación y la paginación se ejecutan en PostgreSQL.

| Parámetro | Valores | Efecto |
|---|---|---|
| `search` | texto | Búsqueda parcial, sin distinguir mayúsculas, en `nombre`. `%` y `_` se tratan como texto. Vacío se ignora. |
| `titular` | `true` o `false` | Filtra por el campo booleano. |
| `posicion` | las cuatro posiciones | Filtra por el campo de valores cerrados. |
| `propietario` | entero ≥ 1 | Solo los jugadores de ese usuario (consulta paginada por propietario). |
| `sort` | `nombre` o `goles` | Columna de ordenación (lista blanca). En caso de empate, desempata por `id`. |
| `order` | `asc` o `desc` | Sentido de la ordenación (por defecto `asc`). |
| `page` | entero ≥ 1 | Página (por defecto `1`). |
| `limit` | entero de 1 a 100 | Tamaño de página (por defecto `10`). |

Respuesta: `{ "page", "limit", "total", "items": [...] }`. **`total` es el número de elementos del conjunto ya filtrado, antes de paginar.** Una página fuera de rango devuelve `items: []` con el `total` correcto.

**Política única para parámetros inválidos:** un parámetro desconocido (por ejemplo, el `offset` de P1) o con un valor inválido responde `400` con todas las incidencias. Los campos desconocidos del cuerpo, en cambio, se descartan.

### Estadísticas: `GET /jugadores/stats`

Consulta agregada calculada en PostgreSQL en cada petición (nunca se almacena): `{ "total", "titulares", "mediaGoles", "porPosicion": { portero, defensa, centrocampista, delantero } }`. Se declara antes de `/:id` para que `stats` no se lea como un id.

### Ejemplos

```bash
# Login
curl -s -X POST localhost:3000/auth/login -H "Content-Type: application/json" \
  -d '{"email":"usuario@racing.test","password":"Racing2026!"}'
# {"token":"eyJ...","user":{"id":2,"email":"usuario@racing.test","role":"user"}}

# Listado paginado y filtrado (público)
curl -s "localhost:3000/jugadores?posicion=delantero&sort=goles&order=desc&page=1&limit=3"

# Crear (con token)
curl -i -X POST localhost:3000/jugadores -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"nombre":"Nuevo Jugador","posicion":"defensa"}'

# Sin token: 401. Jugador de otro usuario: 403
curl -i -X DELETE localhost:3000/jugadores/1 -H "Authorization: Bearer $TOKEN"
```

## Validación (Zod)

La validación es un middleware reutilizable (`src/middleware/validate.js`) que recibe un esquema de `src/schemas/`:

- `POST` y `PUT` usan el esquema completo (`nombre` y `posicion` obligatorios, `goles: 0` y `titular: false` por defecto). `PATCH` valida solo los campos recibidos y exige al menos uno (`PATCH {}` → `400`).
- Responde `400` con **todas** las incidencias por campo. No convierte tipos: `"10"` no es un entero y `"true"` no es un booleano.
- Descarta los campos desconocidos y el `id` o `propietarioId` enviados por el cliente.
- El mapper `src/mappers/jugadorMapper.js` traduce las columnas de la base (`user_id`) a los nombres del contrato (`propietarioId`).

## Cliente web (React + Vite)

- **Rutas:** `/` (listado), `/jugadores/:id` (detalle), `/jugadores/nuevo` y `/jugadores/:id/editar` (protegidas: sin sesión redirigen a `/login`), `/login` y una ruta de página no encontrada.
- **Sesión:** `AuthContext` hace el login contra la API, guarda el JWT en `localStorage` y recupera la sesión al recargar (descarta el token si ya ha caducado).
- **Peticiones:** `src/api.js` es el único sitio que llama a `fetch`: añade el token, comprueba `response.ok`, convierte los errores en un `ErrorApi` y, ante un `401` de una petición autenticada, cierra la sesión.
- **Datos:** el hook `useApi` (datos, carga, error y recarga) lo usan el listado, el resumen, el detalle y el formulario de edición. El detalle vuelve a consultar cuando cambia el `id` de la ruta.
- **Listado:** búsqueda, filtros, orden y paginación se aplican en el servidor y viven en la URL (`/?posicion=portero&page=2`), y los controles de paginación usan el `total` que devuelve la API.
- **Estados:** carga, error (con «Reintentar»), vacío (distingue «no hay jugadores» de «ningún jugador coincide con los filtros») y éxito.
- **Formulario:** muestra las incidencias de Zod junto a cada campo. Al editar usa `PUT`, porque envía siempre los cuatro campos.
- **Estilos:** un único enfoque (CSS plano en `client/src/styles.css`), foco visible con `:focus-visible` y un breakpoint a 800 px.

## Qué cambió respecto a P1

| Área | Práctica 1 | Práctica 2 |
|---|---|---|
| Datos | Array y contador en memoria (`data/store.js`); se perdían al reiniciar | PostgreSQL con migraciones SQL, y acceso a datos en `src/models/` con la base inyectada |
| Usuarios | No había | Tabla `users`; registro y login con bcrypt (coste 10) y JWT |
| Permisos | Todo era público | Lecturas públicas; escrituras con token; solo el propietario o un administrador modifican |
| Recurso | `id, nombre, goles, titular, posicion` | Igual, más `propietarioId` (solo lectura) |
| Listado | `limit` y `offset`; respuesta: array; total en `X-Total-Count` | `page` y `limit`; respuesta: `{ page, limit, total, items }`; sin `X-Total-Count`. El `offset` ahora es un parámetro desconocido (`400`) |
| Filtros | `search`, `titular`, `posicion` | Los mismos, más `propietario` |
| Filtrado y orden | En JavaScript, sobre el array | En PostgreSQL (`ILIKE`, `WHERE`, `ORDER BY`, `LIMIT` y `OFFSET`) |
| Estadísticas | Calculadas recorriendo el array | Consulta agregada en PostgreSQL |
| Validación | Función propia (`validators/`) | Zod en un middleware reutilizable (`schemas/` y `middleware/validate.js`) |
| Controladores | Síncronos | Asíncronos (Express 5 envía los rechazos al manejador de errores) |
| Respuestas `401` y `403` | No existían | `401` sin identidad válida, `403` si el jugador es ajeno |
| App | `app.js` exportaba la app | `createApp({ ... })` recibe los modelos y el secreto; `server.js` crea el pool |
| Cierre | `Ctrl+C` cortaba el proceso | `SIGINT` y `SIGTERM` cierran el servidor y el pool |
| Cliente | HTML, CSS y JS vanilla en `public/`, servido por Express | React con Vite en `client/`, con login y rutas protegidas. El cliente vanilla sigue en el historial (`p1-entrega`) |

Se conserva de P1: el dominio y el recurso, `PUT` frente a `PATCH`, el orden «primero 404, luego 400», los ids que no se reutilizan, `PATCH {}` → `400`, la política de parámetros desconocidos y el manejador de errores sin trazas.

Los detalles de la migración (tipos, datos existentes y capas modificadas) están en [`db/migration-notes.md`](db/migration-notes.md).

## Decisiones y por qué

- **Lecturas públicas:** la plantilla es información que cualquiera puede consultar; las escrituras son lo que se protege. Así el listado, el total y `/stats` comparten alcance.
- **`propietarioId` en el contrato:** el cliente lo necesita para decidir qué botones mostrar, sin llamadas extra.
- **Login que siempre responde `401`:** el enunciado dice «401 en caso contrario», y un mensaje único no revela qué correos existen.
- **`bcryptjs` en lugar de `bcrypt`:** genera hashes bcrypt estándar con el mismo coste, pero sin módulo nativo que compilar al instalar.
- **Proxy `/api` en Vite:** evita CORS y evita que las rutas de React (`/jugadores/3`) choquen con las de la API.
- **JWT en `localStorage`:** es lo más sencillo para recuperar la sesión al recargar. Es vulnerable a XSS (una alternativa sería una cookie `httpOnly`); la rotación de tokens queda fuera del alcance.

## Componente de IA agéntica

La carpeta `AI/` continúa el registro de la Práctica 1:

- [`AI/agents.md`](AI/agents.md): el *tester agent* y el agente UX/UI (configuración, contrato y comprobaciones).
- [`AI/review-log.md`](AI/review-log.md): qué se pidió, qué se comprobó, qué se aceptó, corrigió o descartó y por qué, con una reflexión sobre el tiempo ahorrado.
- `AI/checks/api-checks.js` (`npm run check:api`): comprobaciones HTTP de la API. Con la API arrancada y la base recién sembrada (`npm run db:seed`).
- `AI/checks/ui-checks.js`: comprobaciones de la interfaz en un navegador real con Playwright (instalado aparte; las instrucciones están al principio del archivo).

## Fuera de alcance

Despliegue, Docker, CI/CD, OAuth, rotación de tokens, recuperación de contraseña, subida de archivos y un segundo recurso de dominio.
