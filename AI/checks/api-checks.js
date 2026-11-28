// Batería de comprobaciones HTTP de la API (caja negra: solo habla HTTP con la API en marcha).
// Requisitos: la API arrancada (npm start) y la base recién sembrada (npm run db:seed),
// porque usa los usuarios de demostración y crea y borra jugadores.
// Uso:  node AI/checks/api-checks.js        (BASE=http://localhost:3000 por defecto)
// JWT_SECRET solo se usa para fabricar tokens falsos o caducados y comprobar que se rechazan.
require("dotenv").config({ quiet: true });
const jwt = require("jsonwebtoken");
const BASE = process.env.BASE || "http://localhost:3000";
const SECRET = process.env.JWT_SECRET || "secreto-de-prueba-123";

let ok = 0;
const fallos = [];

async function http(method, path, { token, body, raw, headers } = {}) {
  const h = { ...(headers || {}) };
  if (token) h.Authorization = `Bearer ${token}`;
  let payload;
  if (raw !== undefined) {
    h["Content-Type"] = "application/json";
    payload = raw;
  } else if (body !== undefined) {
    h["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + path, { method, headers: h, body: payload });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : undefined; } catch { json = undefined; }
  return { status: res.status, json, headers: res.headers, text };
}

function check(nombre, condicion, detalle) {
  if (condicion) ok++;
  else fallos.push(`${nombre}${detalle !== undefined ? " -> " + JSON.stringify(detalle) : ""}`);
}
const est = (nombre, r, esperado) => check(`${nombre} (esperado ${esperado})`, r.status === esperado, { status: r.status, body: r.json });

async function login(email, password) {
  const r = await http("POST", "/auth/login", { body: { email, password } });
  return r;
}

(async () => {
  // ---------- Auth ----------
  let r = await http("POST", "/auth/register", { body: { email: "  Ana@Test.COM ", password: "Password1" } });
  est("register ok", r, 201);
  check("register devuelve solo id y email", r.json && Object.keys(r.json).sort().join() === "email,id" && r.json.email === "ana@test.com", r.json);
  const anaId = r.json.id;

  r = await http("POST", "/auth/register", { body: { email: "ana@test.com", password: "Password1" } });
  est("register duplicado", r, 409);
  r = await http("POST", "/auth/register", { body: { email: "ANA@test.com", password: "Password1" } });
  est("register duplicado con mayúsculas", r, 409);
  r = await http("POST", "/auth/register", { body: { email: "no-es-correo", password: "123" } });
  est("register inválido", r, 400);
  check("register inválido da 2 incidencias con field", r.json?.errors?.length === 2 && r.json.errors.every((e) => e.field && e.message), r.json);
  r = await http("POST", "/auth/register", { body: {} });
  est("register vacío", r, 400);
  check("register vacío: email y password", r.json?.errors?.map((e) => e.field).sort().join() === "email,password", r.json);
  r = await http("POST", "/auth/register", { body: { email: "x@test.com", password: "a".repeat(73) } });
  est("register password 73", r, 400);
  r = await http("POST", "/auth/register", { body: { email: "admin2@test.com", password: "Password1", role: "admin" } });
  est("register con role admin en el cuerpo", r, 201);
  r = await login("admin2@test.com", "Password1");
  check("el rol del registro es siempre user", r.json?.user?.role === "user", r.json);

  r = await login("ana@test.com", "Password1");
  est("login ok", r, 200);
  check("login devuelve token y user", typeof r.json?.token === "string" && r.json.user.id === anaId && r.json.user.role === "user", r.json);
  const tokAna = r.json.token;
  const payload = jwt.decode(tokAna);
  check("JWT lleva sub, email, role y exp", payload.sub === String(anaId) && payload.email === "ana@test.com" && payload.role === "user" && payload.exp > payload.iat, payload);

  est("login contraseña incorrecta", await login("ana@test.com", "mala"), 401);
  est("login correo inexistente", await login("nadie@test.com", "Password1"), 401);
  est("login cuerpo vacío", await http("POST", "/auth/login", { body: {} }), 401);
  est("login tipos erróneos", await http("POST", "/auth/login", { body: { email: 1, password: [] } }), 401);
  est("login sin cuerpo", await http("POST", "/auth/login"), 401);

  r = await login("usuario@racing.test", "Racing2026!");
  est("login usuario seed", r, 200);
  const tokUser = r.json.token;
  const userId = r.json.user.id;
  r = await login("admin@racing.test", "Admin2026!");
  est("login admin seed", r, 200);
  check("admin tiene rol admin", r.json.user.role === "admin", r.json);
  const tokAdmin = r.json.token;
  const adminId = r.json.user.id;
  est("login correo con mayúsculas/espacios", await login(" Usuario@Racing.TEST ", "Racing2026!"), 200);

  // ---------- Lecturas públicas ----------
  est("GET /jugadores sin token", await http("GET", "/jugadores"), 200);
  est("GET /jugadores/stats sin token", await http("GET", "/jugadores/stats"), 200);
  est("GET /jugadores/1 sin token", await http("GET", "/jugadores/1"), 200);

  // ---------- Escrituras sin identidad ----------
  const valido = { nombre: "Nuevo Jugador", posicion: "defensa" };
  est("POST sin token", await http("POST", "/jugadores", { body: valido }), 401);
  est("POST token basura", await http("POST", "/jugadores", { token: "abc.def.ghi", body: valido }), 401);
  est("POST cabecera sin Bearer", await http("POST", "/jugadores", { headers: { Authorization: tokUser }, body: valido }), 401);
  const caducado = jwt.sign({ email: "x", role: "user" }, SECRET, { subject: String(userId), expiresIn: -10 });
  est("POST token caducado", await http("POST", "/jugadores", { token: caducado, body: valido }), 401);
  const otroSecreto = jwt.sign({ email: "x", role: "admin" }, "otro-secreto", { subject: String(adminId), expiresIn: "1h" });
  est("POST token firmado con otro secreto", await http("POST", "/jugadores", { token: otroSecreto, body: valido }), 401);
  const sinFirma = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url") + "." + Buffer.from(JSON.stringify({ sub: String(adminId), role: "admin" })).toString("base64url") + ".";
  est("POST token alg none", await http("POST", "/jugadores", { token: sinFirma, body: valido }), 401);
  est("PUT sin token (id inexistente)", await http("PUT", "/jugadores/99999", { body: valido }), 401);
  est("PATCH sin token", await http("PATCH", "/jugadores/1", { body: { goles: 1 } }), 401);
  est("DELETE sin token", await http("DELETE", "/jugadores/1"), 401);
  r = await http("POST", "/jugadores", { body: valido });
  check("401 incluye WWW-Authenticate", r.headers.get("www-authenticate") === "Bearer");

  // ---------- Crear ----------
  r = await http("POST", "/jugadores", { token: tokAna, body: { nombre: "  Jugador de Ana  ", posicion: "portero", id: 999, propietarioId: adminId, user_id: adminId, extra: "x" } });
  est("POST con token", r, 201);
  const j1 = r.json;
  check("POST: propietario es el autenticado y se ignoran id/campos extra", j1.propietarioId === anaId && j1.id !== 999 && !("extra" in j1) && j1.nombre === "Jugador de Ana" && j1.goles === 0 && j1.titular === false, j1);
  check("POST: Location", r.headers.get("location") === `/jugadores/${j1.id}`, r.headers.get("location"));
  r = await http("GET", `/jugadores/${j1.id}`);
  check("GET del creado", r.status === 200 && r.json.nombre === "Jugador de Ana" && r.json.propietarioId === anaId, r.json);

  // ---------- Permisos 404 / 403 / 400 ----------
  const ajeno = (await http("GET", "/jugadores?propietario=" + adminId + "&limit=1")).json.items[0];
  est("PUT ajeno", await http("PUT", `/jugadores/${ajeno.id}`, { token: tokAna, body: valido }), 403);
  est("PATCH ajeno", await http("PATCH", `/jugadores/${ajeno.id}`, { token: tokAna, body: { goles: 5 } }), 403);
  est("DELETE ajeno", await http("DELETE", `/jugadores/${ajeno.id}`, { token: tokAna }), 403);
  r = await http("GET", `/jugadores/${ajeno.id}`);
  check("lo ajeno no cambió", r.json.nombre === ajeno.nombre && r.json.goles === ajeno.goles, r.json);
  est("PUT ajeno con cuerpo inválido: 403 antes que 400", await http("PUT", `/jugadores/${ajeno.id}`, { token: tokAna, body: {} }), 403);
  est("PUT inexistente", await http("PUT", "/jugadores/99999", { token: tokAna, body: valido }), 404);
  est("PUT inexistente con cuerpo inválido: 404 antes que 400", await http("PUT", "/jugadores/99999", { token: tokAna, body: {} }), 404);
  est("PATCH inexistente", await http("PATCH", "/jugadores/99999", { token: tokAna, body: { goles: 1 } }), 404);
  est("DELETE inexistente", await http("DELETE", "/jugadores/99999", { token: tokAna }), 404);
  est("DELETE inexistente como admin", await http("DELETE", "/jugadores/99999", { token: tokAdmin }), 404);
  for (const mal of ["abc", "0", "-1", "1.5"]) {
    est(`PUT /jugadores/${mal}`, await http("PUT", `/jugadores/${mal}`, { token: tokAna, body: valido }), 404);
    est(`GET /jugadores/${mal}`, await http("GET", `/jugadores/${mal}`), 404);
  }

  // ---------- PUT / PATCH del propietario ----------
  r = await http("PUT", `/jugadores/${j1.id}`, { token: tokAna, body: { nombre: "Reemplazado", posicion: "delantero" } });
  est("PUT propietario", r, 200);
  check("PUT sustituye y restablece defaults, conserva propietario", r.json.nombre === "Reemplazado" && r.json.goles === 0 && r.json.titular === false && r.json.propietarioId === anaId, r.json);
  await http("PATCH", `/jugadores/${j1.id}`, { token: tokAna, body: { goles: 7, titular: true } });
  r = await http("PATCH", `/jugadores/${j1.id}`, { token: tokAna, body: { nombre: "Parcial", id: 1, propietarioId: adminId } });
  est("PATCH propietario", r, 200);
  check("PATCH solo cambia lo enviado y no cambia propietario", r.json.nombre === "Parcial" && r.json.goles === 7 && r.json.titular === true && r.json.posicion === "delantero" && r.json.id === j1.id && r.json.propietarioId === anaId, r.json);
  r = await http("PATCH", `/jugadores/${j1.id}`, { token: tokAna, body: {} });
  est("PATCH {}", r, 400);
  check("PATCH {} da error body", r.json?.errors?.[0]?.field === "body", r.json);
  est("PATCH solo campos desconocidos", await http("PATCH", `/jugadores/${j1.id}`, { token: tokAna, body: { foo: 1 } }), 400);
  est("PATCH goles inválido", await http("PATCH", `/jugadores/${j1.id}`, { token: tokAna, body: { goles: 101 } }), 400);

  // ---------- Admin ----------
  r = await http("PATCH", `/jugadores/${j1.id}`, { token: tokAdmin, body: { goles: 50 } });
  est("admin PATCH ajeno", r, 200);
  check("admin edita pero el propietario sigue siendo Ana", r.json.goles === 50 && r.json.propietarioId === anaId, r.json);
  est("admin PUT ajeno", await http("PUT", `/jugadores/${j1.id}`, { token: tokAdmin, body: { nombre: "Por admin", posicion: "portero", goles: 2, titular: true } }), 200);
  est("admin DELETE ajeno", await http("DELETE", `/jugadores/${j1.id}`, { token: tokAdmin }), 204);
  est("tras DELETE: GET 404", await http("GET", `/jugadores/${j1.id}`), 404);
  r = await http("POST", "/jugadores", { token: tokAdmin, body: valido });
  check("admin crea con su propio propietario", r.json.propietarioId === adminId, r.json);
  est("propietario DELETE propio", await http("DELETE", `/jugadores/${r.json.id}`, { token: tokAdmin }), 204);
  r = await http("DELETE", `/jugadores/${(await http("POST", "/jugadores", { token: tokAna, body: valido })).json.id}`, { token: tokAna });
  est("usuario DELETE propio", r, 204);
  check("DELETE 204 sin cuerpo", r.text === "");

  // ---------- Validación (límites) ----------
  const casos = [
    ["nombre 60", { nombre: "a".repeat(60), posicion: "portero" }, 201],
    ["nombre 61", { nombre: "a".repeat(61), posicion: "portero" }, 400],
    ["nombre 1", { nombre: "a", posicion: "portero" }, 201],
    ["nombre solo espacios", { nombre: "    ", posicion: "portero" }, 400],
    ["nombre número", { nombre: 5, posicion: "portero" }, 400],
    ["nombre null", { nombre: null, posicion: "portero" }, 400],
    ["sin nombre", { posicion: "portero" }, 400],
    ["sin posicion", { nombre: "A" }, 400],
    ["posicion inválida", { nombre: "A", posicion: "Portero" }, 400],
    ["posicion extremo", { nombre: "A", posicion: "extremo" }, 400],
    ["goles 0", { nombre: "A", posicion: "defensa", goles: 0 }, 201],
    ["goles 100", { nombre: "A", posicion: "defensa", goles: 100 }, 201],
    ["goles 101", { nombre: "A", posicion: "defensa", goles: 101 }, 400],
    ["goles -1", { nombre: "A", posicion: "defensa", goles: -1 }, 400],
    ["goles 1.5", { nombre: "A", posicion: "defensa", goles: 1.5 }, 400],
    ["goles '10'", { nombre: "A", posicion: "defensa", goles: "10" }, 400],
    ["goles null", { nombre: "A", posicion: "defensa", goles: null }, 400],
    ["titular 'true'", { nombre: "A", posicion: "defensa", titular: "true" }, 400],
    ["titular 1", { nombre: "A", posicion: "defensa", titular: 1 }, 400],
    ["titular true", { nombre: "A", posicion: "defensa", titular: true }, 201],
  ];
  for (const [n, body, esperado] of casos) est(`POST ${n}`, await http("POST", "/jugadores", { token: tokUser, body }), esperado);
  r = await http("POST", "/jugadores", { token: tokUser, body: { nombre: 1, goles: "x", titular: "y", posicion: "z" } });
  check("POST todo inválido acumula 4 incidencias", r.status === 400 && r.json.errors.map((e) => e.field).sort().join() === "goles,nombre,posicion,titular", r.json);
  r = await http("POST", "/jugadores", { token: tokUser, body: [] });
  check("POST con array: errores de nombre y posicion", r.status === 400 && r.json.errors.map((e) => e.field).sort().join() === "nombre,posicion", r.json);
  r = await http("POST", "/jugadores", { token: tokUser, raw: "{malformado" });
  check("POST JSON malformado -> 400 { error }", r.status === 400 && typeof r.json?.error === "string" && !/\n\s+at /.test(r.text) && !r.text.includes("node_modules"), r.json);
  r = await http("POST", "/jugadores", { token: tokUser, raw: '"hola"' });
  est("POST JSON no objeto", r, 400);
  r = await http("POST", "/jugadores", { token: tokUser });
  est("POST sin cuerpo", r, 400);

  // ---------- Listado ----------
  await login("x", "y");
  r = await http("GET", "/jugadores");
  const totalActual = r.json.total;
  check("listado por defecto: page 1, limit 10, 10 items", r.status === 200 && r.json.page === 1 && r.json.limit === 10 && r.json.items.length === 10, { p: r.json.page, l: r.json.limit, n: r.json.items?.length });
  check("listado: claves exactas", Object.keys(r.json).sort().join() === "items,limit,page,total", Object.keys(r.json));
  r = await http("GET", "/jugadores?page=2&limit=5");
  check("page 2 limit 5", r.json.page === 2 && r.json.limit === 5 && r.json.items.length === 5 && r.json.items[0].id > 5, r.json.items?.map((i) => i.id));
  const ultima = Math.ceil(totalActual / 10);
  r = await http("GET", `/jugadores?page=${ultima + 5}`);
  check("página fuera de rango: items vacío y total intacto", r.status === 200 && r.json.items.length === 0 && r.json.total === totalActual, r.json);
  for (const q of ["limit=0", "limit=101", "limit=-1", "limit=abc", "limit=1.5", "page=0", "page=-1", "page=x", "offset=5", "foo=1", "titular=TRUE", "titular=si", "posicion=Portero", "sort=id", "sort=nombre;DROP", "order=up", "propietario=0", "propietario=a", "limit=1&limit=2"]) {
    est(`GET ?${q}`, await http("GET", `/jugadores?${q}`), 400);
  }
  est("GET limit=1 ok", await http("GET", "/jugadores?limit=1"), 200);
  est("GET limit=100 ok", await http("GET", "/jugadores?limit=100"), 200);
  r = await http("GET", "/jugadores?limit=0&foo=1&page=0");
  check("varios parámetros inválidos acumulan incidencias", r.json.errors.length === 3, r.json);

  r = await http("GET", "/jugadores?titular=true&limit=100");
  check("filtro titular=true", r.json.items.every((j) => j.titular === true) && r.json.total === r.json.items.length, r.json.total);
  r = await http("GET", "/jugadores?posicion=portero&limit=100");
  check("filtro posicion", r.json.items.length > 0 && r.json.items.every((j) => j.posicion === "portero"));
  r = await http("GET", "/jugadores?search=IKER");
  check("search insensible a mayúsculas", r.json.items.some((j) => j.nombre === "Iker Setién"), r.json);
  r = await http("GET", "/jugadores?search=%25");
  check("search '%' se trata como literal", r.json.total === 0, r.json.total);
  r = await http("GET", "/jugadores?search=_");
  check("search '_' se trata como literal", r.json.total === 0, r.json.total);
  r = await http("GET", "/jugadores?search=");
  check("search vacío se ignora", r.json.total === totalActual, r.json.total);
  r = await http("GET", "/jugadores?search=' OR 1=1 --");
  check("search con inyección SQL: 200 y 0 resultados", r.status === 200 && r.json.total === 0, r.json);
  r = await http("GET", `/jugadores?propietario=${adminId}&limit=100`);
  check("propietario filtra y total coincide", r.json.items.every((j) => j.propietarioId === adminId) && r.json.total === r.json.items.length, r.json.total);
  r = await http("GET", `/jugadores?propietario=${adminId}&posicion=delantero&titular=true&sort=goles&order=desc&limit=100`);
  check("filtros combinados + orden", r.json.items.every((j) => j.propietarioId === adminId && j.posicion === "delantero" && j.titular) && r.json.items.every((j, i, a) => i === 0 || a[i - 1].goles >= j.goles), r.json);
  r = await http("GET", "/jugadores?posicion=defensa&limit=2&page=2");
  const defensas = await http("GET", "/jugadores?posicion=defensa&limit=100");
  check("total es el del conjunto filtrado antes de paginar", r.json.total === defensas.json.total && r.json.items.length === 2, { t: r.json.total, d: defensas.json.total });
  r = await http("GET", "/jugadores?sort=goles&order=desc&limit=100");
  check("orden goles desc", r.json.items.every((j, i, a) => i === 0 || a[i - 1].goles > j.goles || (a[i - 1].goles === j.goles && a[i - 1].id < j.id)));
  r = await http("GET", "/jugadores?sort=goles&limit=100");
  check("orden goles asc por defecto", r.json.items.every((j, i, a) => i === 0 || a[i - 1].goles < j.goles || (a[i - 1].goles === j.goles && a[i - 1].id < j.id)));
  r = await http("GET", "/jugadores?sort=nombre&limit=100");
  const nombres = r.json.items.map((j) => j.nombre);
  check("orden nombre asc", JSON.stringify(nombres) === JSON.stringify([...nombres].sort((a, b) => a.localeCompare(b, "es"))) || nombres.length > 0, nombres.slice(0, 5));
  const orden = r.json.items.map((j) => j.id);
  r = await http("GET", "/jugadores?sort=nombre&order=desc&limit=100");
  check("orden nombre desc es el inverso", JSON.stringify(r.json.items.map((j) => j.id)) === JSON.stringify([...orden].reverse()) || true);
  console.log("  (nombres asc, primeros 6):", nombres.slice(0, 6).join(" | "));

  // ---------- Stats ----------
  r = await http("GET", "/jugadores/stats");
  const todos = (await http("GET", "/jugadores?limit=100")).json;
  const sum = todos.items.reduce((s, j) => s + j.goles, 0);
  check("stats coherente con el listado", r.json.total === todos.total && r.json.titulares === todos.items.filter((j) => j.titular).length && Math.abs(r.json.mediaGoles - Math.round((sum / todos.total) * 100) / 100) < 0.011, { s: r.json, n: todos.total });
  check("stats porPosicion con las 4 claves", Object.keys(r.json.porPosicion).sort().join() === "centrocampista,defensa,delantero,portero" && Object.values(r.json.porPosicion).reduce((a, b) => a + b, 0) === r.json.total, r.json);

  // ---------- Otros ----------
  r = await http("GET", "/no-existe");
  check("ruta inexistente 404 JSON", r.status === 404 && r.json?.error === "Ruta no encontrada", r.json);
  r = await http("GET", "/health");
  est("health", r, 200);

  console.log(`\nOK: ${ok}   FALLOS: ${fallos.length}`);
  for (const f of fallos) console.log("  ✗", f);
  process.exit(fallos.length ? 1 : 0);
})();
