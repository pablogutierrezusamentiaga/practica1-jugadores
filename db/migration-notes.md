# Notas de migración: de P1 (memoria) a PostgreSQL

Este documento recoge la correspondencia entre los campos de la Práctica 1 y PostgreSQL, los cambios de tipo o nombre, el tratamiento de los datos existentes y las capas que se modificaron.

## 1. Correspondencia de campos

### Tabla `jugadores` (recurso principal)

| Campo en P1 (JSON) | Tipo en P1 | Columna en PostgreSQL | Tipo en PostgreSQL | Cambio |
|---|---|---|---|---|
| `id` | entero, de un contador en memoria | `id` | `INTEGER GENERATED ALWAYS AS IDENTITY` (clave primaria) | Lo genera la base. Sigue sin reutilizarse tras borrar. |
| `nombre` | texto de 1 a 60 caracteres (con `trim`) | `nombre` | `VARCHAR(60) NOT NULL` + `CHECK (char_length(btrim(nombre)) >= 1)` | Misma regla. El recorte lo hace Zod; la restricción de la base es una red de seguridad. |
| `goles` | entero de 0 a 100 (defecto 0) | `goles` | `INTEGER NOT NULL DEFAULT 0` + `CHECK (goles BETWEEN 0 AND 100)` | El rango pasa a ser también una restricción de la base. |
| `titular` | booleano (defecto `false`) | `titular` | `BOOLEAN NOT NULL DEFAULT false` | Sin cambio. |
| `posicion` | uno de cuatro valores | `posicion` | `VARCHAR(20) NOT NULL` + `CHECK (posicion IN (...))` | Se eligió `CHECK` en vez de un tipo `ENUM` porque añadir o quitar un valor es una migración más sencilla. |
| — (nuevo) | — | `user_id` | `INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Clave foránea al propietario. En HTTP se expone como **`propietarioId`** (lo traduce el mapper). |
| — (nuevo) | — | `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` | Solo en base de datos; no sale en la API. |

Índice: `jugadores_user_id_idx` sobre `user_id`, porque la consulta por propietario es de las más habituales.

### Tabla `users` (nueva)

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INTEGER GENERATED ALWAYS AS IDENTITY` | Clave primaria. |
| `email` | `VARCHAR(255) NOT NULL UNIQUE` | Único. `CHECK (email = lower(email))` obliga a guardarlo en minúsculas. |
| `password_hash` | `TEXT NOT NULL` | Hash de bcrypt (coste 10). La contraseña nunca se guarda. |
| `role` | `VARCHAR(10) NOT NULL DEFAULT 'user'` | `CHECK (role IN ('user', 'admin'))`. |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` | Fecha de creación. |

### Nombres: base de datos y contrato HTTP

La base usa `snake_case` (`user_id`, `created_at`, `password_hash`); el contrato HTTP conserva los nombres de P1 en español. La traducción vive en `src/mappers/jugadorMapper.js` (`user_id` → `propietarioId`). El resto de campos tienen el mismo nombre en los dos lados.

## 2. Migraciones

| Archivo | Contenido |
|---|---|
| `migrations/001_create_users.sql` | Tabla `users` y sus restricciones. |
| `migrations/002_create_jugadores.sql` | Tabla `jugadores`, la clave foránea a `users` y el índice. |

`npm run db:migrate` aplica en orden las migraciones pendientes y anota cada una en la tabla `schema_migrations`. Cada migración se ejecuta dentro de una transacción: si falla, se deshace entera. Volver a ejecutarlo no repite nada.

## 3. Tratamiento de los datos existentes

- **P1 no tenía datos que migrar.** Su almacén era un array en memoria que desaparecía al apagar el servidor, así que no hay ninguna base ni archivo anterior que convertir.
- **Los datos iniciales** (`db/seed.sql`) son ficticios: 2 usuarios (uno `user` y un `admin`) y 26 jugadores repartidos entre ellos, para poder probar permisos y paginación. El script vacía `users` y `jugadores` (`TRUNCATE ... RESTART IDENTITY CASCADE`) antes de cargar, así que **borra todo lo que hubiera**: es para desarrollo y demostración.
- **Si hubiera que importar jugadores de P1** (por ejemplo, de una respuesta guardada de `GET /jugadores`), cada uno necesitaría un propietario: se insertarían con un `user_id` elegido, porque en P1 no existía ese concepto. Los campos de P1 caben sin cambios en las columnas de arriba.
- **Los ids cambian de origen:** ya no los asigna el contador en memoria. Con la base recién sembrada, los jugadores empiezan en el 1.

## 4. Diferencias de comportamiento a tener en cuenta

| Tema | En P1 (JavaScript) | En P2 (PostgreSQL) |
|---|---|---|
| Búsqueda por nombre | `toLowerCase().includes(...)` | `ILIKE '%texto%'`; `%` y `_` del texto se escapan para tratarlos como literales. |
| Orden por nombre | `localeCompare(..., "es")` | `ORDER BY nombre`: el criterio lo marca la **collation** de la base de datos (con `en_US.UTF-8` o similar, las tildes se ordenan junto a su letra; con una base en `C`, irían después de la `z`). |
| Desempate | Por `id` | Por `id` (`ORDER BY <columna>, id ASC`), para que la paginación sea estable. |
| Paginación | `limit` y `offset`; total en `X-Total-Count` | `page` y `limit`; total dentro de la respuesta. |
| Estadísticas | Se recorría el array | `count(*)`, `count(*) FILTER (WHERE titular)`, `avg(goles)` y un `LEFT JOIN` sobre la lista de posiciones para que las que tienen 0 también salgan. |
| Concurrencia | Un solo hilo y funciones síncronas | La base resuelve la concurrencia; las operaciones son asíncronas. |
| Persistencia | Se perdía al reiniciar | Los datos y los ids sobreviven al reinicio del servidor. |

## 5. Seguridad de las consultas

- Todos los valores viajan como **parámetros** (`$1`, `$2`...); ninguno se concatena en el SQL.
- La ordenación usa una **lista blanca de columnas** (`nombre` y `goles`): el valor de `sort` que llega por la URL se traduce a una columna conocida y nunca se escribe tal cual en la consulta. La dirección también sale de una tabla fija (`asc` / `desc`).
- La actualización parcial (`PATCH`) solo puede tocar las columnas de una lista blanca (`nombre`, `goles`, `titular`, `posicion`).

## 6. Capas modificadas

| Capa | Cambio |
|---|---|
| Datos | `src/data/store.js` (array en memoria) → `src/models/jugadoresModel.js` y `usersModel.js`, con la base de datos inyectada y consultas parametrizadas. Las funciones ahora son asíncronas. |
| Mapper | Nuevo: `src/mappers/jugadorMapper.js` (columnas → contrato HTTP). |
| Validación | `src/validators/jugadoresValidator.js` → esquemas Zod en `src/schemas/` y middleware `src/middleware/validate.js`. |
| Autenticación | Nuevo: `src/auth/tokens.js`, `src/middleware/auth.js`, controlador y rutas de `/auth`. |
| Controladores y rutas | Asíncronos; las rutas encadenan autenticación, carga y comprobación del propietario, y validación. |
| Aplicación | `src/app.js` exporta `createApp({ ... })` con las dependencias inyectadas; `src/server.js` lee el entorno, crea el pool de `pg` y cierra con orden. |
| Base de datos | Nuevo: `db/` (migraciones, `migrate.js`, `seed.js`, `seed.sql`). |
| Cliente | `public/` (HTML, CSS y JS vanilla) → `client/` (React con Vite). |
| Configuración | Nuevo: `.env.example` (`DATABASE_URL`, `JWT_SECRET`, `PORT`, `JWT_EXPIRES_IN`) y carga con `dotenv`. |
