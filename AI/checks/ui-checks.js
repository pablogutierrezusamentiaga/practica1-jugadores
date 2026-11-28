// Comprobaciones de interfaz en un navegador real (Playwright) sobre el cliente React.
// Requisitos: API en marcha, cliente en marcha (npm run client:dev), base recién sembrada
// y Playwright instalado aparte (no es dependencia del proyecto):
//   npm install --no-save playwright && npx playwright install chromium
// Al final apaga la API para comprobar el mensaje de "sin conexión": hay que volver a arrancarla.
// Uso:  node AI/checks/ui-checks.js   (CLIENT_URL=http://localhost:5173; CHROME_PATH opcional)
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const SP = require("os").tmpdir();
const BASE = process.env.CLIENT_URL || "http://localhost:5173";

let ok = 0;
const fallos = [];
function check(nombre, cond, detalle) {
  if (cond) ok++;
  else fallos.push(`${nombre}${detalle !== undefined ? " -> " + JSON.stringify(detalle) : ""}`);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const erroresConsola = [];
  page.on("pageerror", (e) => erroresConsola.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erroresConsola.push(m.text()); });
  page.on("dialog", (d) => d.accept());

  // ---- Listado (anónimo)
  await page.goto(BASE + "/");
  await page.waitForSelector("table tbody tr");
  check("lista 10 filas", (await page.locator("tbody tr").count()) === 10);
  check("resumen de paginación", (await page.locator(".paginacion__resumen").innerText()) === "Mostrando 1–10 de 26", await page.locator(".paginacion__resumen").innerText());
  check("stats visibles (26 jugadores)", (await page.locator(".stats__lista").innerText()).includes("26"));
  check("anónimo no ve 'Nuevo jugador'", (await page.getByRole("link", { name: "Nuevo jugador" }).count()) === 0);
  check("anónimo no ve Editar/Eliminar", (await page.getByRole("button", { name: /Eliminar/ }).count()) === 0);
  await page.screenshot({ path: SP + "/shot-lista.png", fullPage: true });

  // ---- Búsqueda en servidor
  await page.fill("#f-search", "iker");
  await page.waitForFunction(() => document.querySelectorAll("tbody tr").length === 1);
  check("búsqueda 'iker' -> 1 fila", (await page.locator("tbody tr").count()) === 1);
  check("URL conserva search", page.url().includes("search=iker"), page.url());
  check("resumen 1 de 1", (await page.locator(".paginacion__resumen").innerText()) === "Mostrando 1–1 de 1");
  await page.fill("#f-search", "zzzz");
  await page.waitForSelector(".estado--vacio");
  check("vacío por filtros", (await page.locator(".estado--vacio").innerText()).includes("Ningún jugador coincide"));
  await page.getByRole("button", { name: "Limpiar filtros" }).first().click();
  await page.waitForFunction(() => document.querySelectorAll("tbody tr").length === 10);

  // ---- Filtros, orden y paginación
  await page.selectOption("#f-posicion", "portero");
  await page.waitForFunction(() => document.querySelectorAll("tbody tr").length === 3);
  check("filtro portero -> 3", (await page.locator(".paginacion__resumen").innerText()) === "Mostrando 1–3 de 3");
  await page.selectOption("#f-posicion", "");
  await page.waitForFunction(() => document.querySelectorAll("tbody tr").length === 10);
  await page.selectOption("#f-orden", "goles:desc");
  await page.waitForFunction(() => document.querySelector("tbody tr th a")?.textContent === "Iker Setién");
  check("orden goles desc: primero Iker Setién", true);
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.waitForFunction(() => document.querySelector(".paginacion__resumen")?.textContent.includes("11–20"));
  check("página 2", (await page.locator(".paginacion__botones span").innerText()) === "Página 2 de 3");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.waitForFunction(() => document.querySelector(".paginacion__resumen")?.textContent.includes("21–26"));
  check("última página: Siguiente deshabilitado", await page.getByRole("button", { name: "Siguiente" }).isDisabled());
  await page.selectOption("#f-limit", "5");
  await page.waitForFunction(() => document.querySelector(".paginacion__resumen")?.textContent === "Mostrando 1–5 de 26");
  check("limit 5 vuelve a página 1", true);
  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await page.selectOption("#f-limit", "10");
  await page.waitForFunction(() => document.querySelectorAll("tbody tr").length === 10);

  // ---- Rutas protegidas
  await page.goto(BASE + "/jugadores/nuevo");
  await page.waitForURL("**/login");
  check("sin sesión /jugadores/nuevo -> /login", true);
  check("aviso 'Inicia sesión para continuar'", (await page.locator("body").innerText()).includes("Inicia sesión para continuar"));

  // ---- Login: error y éxito
  await page.fill("#email", "usuario@racing.test");
  await page.fill("#password", "mala-contraseña");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForSelector("text=Correo o contraseña incorrectos");
  check("credenciales erróneas muestran mensaje", (await page.locator("body").innerText()).includes("Correo o contraseña incorrectos"));
  check("sigue en /login", page.url().endsWith("/login"));
  await page.fill("#password", "Racing2026!");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/jugadores/nuevo");
  check("tras login vuelve a /jugadores/nuevo", true);
  check("cabecera muestra el correo", (await page.locator(".sesion").innerText()).includes("usuario@racing.test"));
  check("token guardado en localStorage", !!(await page.evaluate(() => localStorage.getItem("racing.token"))));

  // ---- Formulario: errores del servidor junto a cada campo
  await page.getByRole("button", { name: "Crear jugador" }).click();
  await page.waitForSelector("#nombre-error");
  check("error junto a nombre", (await page.locator("#nombre-error").innerText()).includes("obligatorio"), await page.locator("#nombre-error").innerText());
  check("error junto a posición", (await page.locator("#posicion-error").innerText()).includes("obligatoria"));
  check("campo marcado aria-invalid", (await page.locator("#nombre").getAttribute("aria-invalid")) === "true");
  await page.screenshot({ path: SP + "/shot-form-errores.png", fullPage: true });
  await page.fill("#nombre", "Jugador E2E");
  await page.selectOption("#posicion", "defensa");
  await page.fill("#goles", "150");
  await page.getByRole("button", { name: "Crear jugador" }).click();
  await page.waitForSelector("#goles-error");
  check("error goles 150", (await page.locator("#goles-error").innerText()).includes("entre 0 y 100"));
  check("el error de nombre desaparece al corregirlo", (await page.locator("#nombre-error").count()) === 0);

  // ---- Crear, ver detalle, editar
  await page.fill("#goles", "4");
  await page.check("#titular");
  await page.getByRole("button", { name: "Crear jugador" }).click();
  await page.waitForSelector("h1:has-text('Jugador E2E')");
  const urlDetalle = page.url();
  check("tras crear va al detalle", /\/jugadores\/\d+$/.test(urlDetalle), urlDetalle);
  check("aviso de éxito", (await page.locator(".aviso--exito").innerText()).includes("creado correctamente"));
  check("detalle muestra datos", (await page.locator(".detalle__datos").innerText()).includes("Defensa") && (await page.locator(".detalle__datos").innerText()).includes("4"));
  await page.screenshot({ path: SP + "/shot-detalle.png", fullPage: true });
  const idCreado = urlDetalle.split("/").pop();

  await page.getByRole("link", { name: "Editar" }).click();
  await page.waitForSelector("#nombre");
  await page.waitForFunction(() => document.querySelector("#nombre").value === "Jugador E2E");
  check("editar precarga valores", (await page.inputValue("#goles")) === "4" && (await page.locator("#titular").isChecked()));
  await page.fill("#nombre", "Jugador E2E editado");
  await page.fill("#goles", "7");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await page.waitForSelector("h1:has-text('Jugador E2E editado')");
  check("editar guarda (PUT) y muestra aviso", (await page.locator(".aviso--exito").innerText()).includes("actualizado"));

  // ---- Jugador ajeno: sin botones de edición; 403 si se fuerza
  await page.goto(BASE + "/jugadores/1");
  await page.waitForSelector("h1");
  check("detalle ajeno sin botón Editar", (await page.getByRole("link", { name: "Editar" }).count()) === 0);
  await page.goto(BASE + "/jugadores/1/editar");
  await page.waitForSelector(".aviso--error");
  check("editar ajeno: mensaje de permiso", (await page.locator("body").innerText()).includes("No tienes permiso"));

  // ---- Detalle vuelve a consultar al cambiar el id de la ruta
  await page.goto(BASE + "/jugadores/2");
  await page.waitForSelector("h1:has-text('Carlos Cuétara')");
  await page.evaluate(() => { window.history.pushState({}, "", "/jugadores/3"); window.dispatchEvent(new PopStateEvent("popstate")); });
  await page.waitForSelector("h1:has-text('Iker Setién')");
  check("el detalle vuelve a consultar al cambiar el id", true);
  await page.goto(BASE + "/jugadores/99999");
  await page.waitForSelector(".estado--error");
  check("detalle inexistente: error 404 legible", (await page.locator(".estado--error").innerText()).includes("Jugador no encontrado"));
  await page.goto(BASE + "/jugadores/abc");
  await page.waitForSelector(".estado--error");
  check("detalle con id 'abc': error legible", (await page.locator(".estado--error").innerText()).includes("Jugador no encontrado"));

  // ---- Eliminar desde la lista (propio) y filtro "solo mis jugadores"
  await page.goto(BASE + "/");
  await page.waitForSelector("tbody tr");
  await page.locator(".casilla input").click();
  await page.waitForFunction(() => document.querySelector(".paginacion__resumen")?.textContent.endsWith("de 14"));
  check("solo mis jugadores: 13 + el creado = 14", true);
  const botonesEliminar = await page.getByRole("button", { name: /^Eliminar a / }).count();
  check("en mis jugadores hay botón eliminar en todas las filas visibles", botonesEliminar === (await page.locator("tbody tr").count()), botonesEliminar);
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.waitForFunction(() => document.querySelector(".paginacion__resumen")?.textContent === "Mostrando 11–14 de 14");
  await page.getByRole("button", { name: "Eliminar a Jugador E2E editado" }).click();
  await page.waitForSelector(".aviso--exito");
  check("eliminar muestra aviso", (await page.locator(".aviso--exito").innerText()).includes("eliminado"));
  await page.waitForFunction(() => document.querySelector(".paginacion__resumen")?.textContent.endsWith("de 13"));
  check("la lista y el total se actualizan tras eliminar", true);

  // ---- Recuperar sesión al recargar
  await page.reload();
  await page.waitForSelector("tbody tr");
  check("la sesión se recupera al recargar", (await page.locator(".sesion").innerText()).includes("usuario@racing.test"));

  // ---- 401 de una petición autenticada: cierra sesión
  await page.evaluate(() => {
    const [h, p] = localStorage.getItem("racing.token").split(".");
    localStorage.setItem("racing.token", `${h}.${p}.firmainvalidafirmainvalidafirmainvalida`);
  });
  await page.goto(BASE + "/jugadores/nuevo");
  await page.fill("#nombre", "No se guardará");
  await page.selectOption("#posicion", "portero");
  await page.getByRole("button", { name: "Crear jugador" }).click();
  await page.waitForURL("**/login");
  check("un 401 autenticado cierra la sesión y lleva al login", true);
  check("aviso de sesión caducada", (await page.locator("body").innerText()).includes("Tu sesión ha caducado"));
  check("token borrado", (await page.evaluate(() => localStorage.getItem("racing.token"))) === null);

  // ---- Admin
  await page.fill("#email", "admin@racing.test");
  await page.fill("#password", "Admin2026!");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForSelector(".sesion__usuario");
  await page.goto(BASE + "/");
  await page.waitForSelector("tbody tr");
  check("admin ve Eliminar en todas las filas", (await page.getByRole("button", { name: /^Eliminar a / }).count()) === 10);
  check("admin ve la etiqueta admin", (await page.locator(".sesion").innerText()).includes("admin"));

  // ---- Cerrar sesión
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.waitForSelector("text=Iniciar sesión");
  check("cerrar sesión", (await page.evaluate(() => localStorage.getItem("racing.token"))) === null);

  // ---- 404
  await page.goto(BASE + "/nada-por-aqui");
  check("ruta no encontrada", (await page.locator("h1").innerText()) === "Página no encontrada");

  // ---- Responsive 375px
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(BASE + "/");
  await page.waitForSelector("tbody tr");
  const desbordaBody = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check("sin desbordamiento horizontal de la página a 375px", !desbordaBody);
  await page.screenshot({ path: SP + "/shot-movil.png", fullPage: true });

  // ---- API caída
  try { execSync("pkill -f '[n]ode src/server.js'"); } catch {}
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(BASE + "/");
  await page.waitForSelector(".estado--error");
  const cuerpo = await page.locator("body").innerText();
  check("API caída: mensaje de conexión legible", cuerpo.includes("No se pudo conectar con el servidor") || cuerpo.includes("Error"), cuerpo.slice(0, 300));
  check("API caída: no queda 'Cargando' colgado", (await page.locator(".estado--carga").count()) === 0);
  await page.screenshot({ path: SP + "/shot-api-caida.png", fullPage: true });

  check("sin errores de consola ni excepciones", erroresConsola.length === 0, erroresConsola);

  await browser.close();
  console.log(`\nOK: ${ok}   FALLOS: ${fallos.length}`);
  for (const f of fallos) console.log("  ✗", f);
  process.exit(fallos.length ? 1 : 0);
})().catch((e) => { console.error("ERROR DEL SCRIPT:", e.message.split("\n").slice(0, 6).join("\n")); process.exit(2); });
