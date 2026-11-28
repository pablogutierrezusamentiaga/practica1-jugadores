# Review log

Este registro continúa el de la Práctica 1. La **Parte 1** (resto de este bloque, hasta «Cómo reproducir la verificación») es el *tester agent* de P1; la **Parte 2** ([saltar](#parte-2-práctica-2)) recoge el *tester agent* y el agente UX/UI de P2.

# Parte 1: Práctica 1 — tester agent

Registro de la revisión crítica del único *tester agent* de la Práctica 1. Para cada aportación relevante del agente se indica qué se solicitó, qué devolvió, qué se corrigió o rechazó y el motivo. El prompt, el contrato y las 130 comprobaciones están en [`agents.md`](agents.md).

## Resumen

- **Agente:** un único *tester agent* de caja negra. Recibió solo el contrato de la API (reproducido en `agents.md`) y la API en ejecución en `http://localhost:3000`, sin acceso a la implementación.
- **Resultado:** 130 comprobaciones HTTP en 13 bloques (A a M), de las cuales 31 quedaron marcadas como SUPUESTO.
- **Revisión:** las 130 se ejecutaron a mano, en orden, con la API recién arrancada, comparando código de estado, cabeceras y estructura del cuerpo con lo esperado. Después se repitió la batería de forma automatizada sobre un clon limpio del repositorio (commit `5066909`, antes de añadir `AI/`): 117 comprobaciones con resultado definido por el contrato, todas correctas; 13 comprobaciones fuera del contrato, observadas y registradas. Además, los 130 comandos de `agents.md`, copiados sin modificar, dan los mismos códigos de estado.
- **Código de la API corregido a raíz de la revisión:** ninguno. La salida del agente no reveló ningún incumplimiento del contrato.
- **Salida del agente rechazada o corregida:** una predicción (caso 123) y una limitación de diseño de la batería (entrada 5).

## Entrada 1. Batería inicial de 130 comprobaciones

- **Solicitado:** generar comprobaciones HTTP de caja negra a partir del contrato, con comando `curl -i`, resultado esperado y marca SUPUESTO cuando dependan de algo que el contrato no especifica; ordenadas para ejecutarse en secuencia con la colección vacía.
- **Devuelto:** 130 comprobaciones con validación de cada campo (límites incluidos), 404, parámetros de consulta inválidos y desconocidos, PUT frente a PATCH, filtros combinados, ordenación, paginación, estadísticas y borrado.
- **Revisión:** se comprobaron también los valores calculados por el agente (medias de las estadísticas, orden por nombre y por goles, ventanas de paginación y filtros combinados). Todos coincidieron con el comportamiento de la API.
- **Corregido o rechazado:** nada con resultado definido por el contrato.
- **Motivo:** las 117 comprobaciones con resultado definido coinciden con el contrato, así que no hay nada que corregir en la API ni en la batería.

## Entrada 2. Supuestos que el agente marcó, y cómo se resolvieron

- **Solicitado:** no inventar comportamientos fuera del contrato y marcarlos como SUPUESTO.
- **Devuelto:** 31 supuestos. Los que condicionaban otras comprobaciones se verificaron con las propias ejecuciones:

| Supuesto del agente | Casos | Resultado observado | Decisión |
|---|---|---|---|
| `X-Total-Count` es el total tras filtrar y antes de paginar | 38, 48, 72, 73 | Confirmado (por ejemplo, `limit=3` devuelve 3 elementos y `X-Total-Count: 7`) | Aceptado |
| `PUT` restablece a su valor por defecto los campos omitidos | 80, 81 | Confirmado (`goles: 0`, `titular: false`) | Aceptado; coincide con el README |
| Un `400` no modifica el recurso | 86, 104 | Confirmado | Aceptado |
| Un id borrado no se reutiliza | 116 | Confirmado (tras borrar el 7, el nuevo jugador recibe el id 8) | Aceptado |
| `Location` apunta al recurso creado | 23, 116 | `/jugadores/1` y `/jugadores/8` | Aceptado |
| Rutas inexistentes responden JSON | 4 | `Content-Type: application/json` | Aceptado |
| Redondeo y forma de `mediaGoles` y `porPosicion` | 2, 78, 107, 115, 117 | `mediaGoles` con 2 decimales (23.71, 22.86…); `porPosicion` es un objeto con las cuatro posiciones, también con la colección vacía (todas a 0) | Aceptado; se comprobó con tolerancia |
| `order` por defecto | 57 | Ascendente (el README lo documenta) | Aceptado |

- **Corregido o rechazado:** nada.
- **Motivo:** el agente marcó correctamente como supuestos los puntos que el contrato no define y no los presentó como hechos.

## Entrada 3. Predicción del agente rechazada: PATCH con cuerpo vacío (caso 123)

- **Solicitado:** comportamiento de `PATCH /jugadores/:id` con cuerpo `{}`.
- **Devuelto:** "200 con el jugador sin cambios (probable)", marcado como SUPUESTO porque el contrato no lo define.
- **Observado:** `400` con `{"errors":[{"field":"body","message":"Debes enviar al menos un campo para actualizar"}]}`.
- **Rechazado:** la predicción del agente. **No se cambió la API.**
- **Motivo:** el contrato exige "validación parcial" pero no dice qué pasa sin campos. Un `PATCH` que no actualiza nada es probablemente un error del cliente, y devolver `400` con la estructura `errors` es coherente con el resto de la API. La decisión está documentada en el README ("exige al menos un campo válido").

## Entrada 4. Casos fuera del contrato que el agente dejó abiertos (118 a 130)

- **Solicitado:** comprobar qué hace la API donde el contrato no especifica nada.
- **Devuelto:** 13 casos con un resultado esperado alternativo ("201 o 400", "200 o 400", "404 o 405"…), todos marcados como SUPUESTO.
- **Observado y decidido:**

| Caso | Qué se probó | Observado | Decisión |
|---|---|---|---|
| 118 | JSON malformado | 400 | Aceptado: se rechaza sin 500 ni trazas |
| 119 | `nombre` solo con espacios | 400 | Aceptado: el nombre se recorta y se trata como vacío (README) |
| 120 | `posicion: "Portero"` | 400 | Aceptado: los valores cerrados distinguen mayúsculas |
| 121 | `goles: null` | 400 | Aceptado: `null` no equivale a campo ausente |
| 122 | 60 caracteres no ASCII (`ñ`) | 201 | Aceptado: se cuentan caracteres, no bytes |
| 123 | PATCH con `{}` | 400 | Ver entrada 3 |
| 124 | PUT inválido sobre id inexistente | 404 | Aceptado: el 404 tiene prioridad sobre la validación |
| 125 | Parámetro repetido (`limit=1&limit=2`) | 400 | Aceptado: se rechaza en lugar de elegir un valor |
| 126 | `Titular=true` | 400 | Aceptado: los nombres de parámetro distinguen mayúsculas |
| 127 | `titular=TRUE` | 400 | Aceptado: solo `true` o `false` en minúsculas |
| 128 | `search=` vacío | 200, con `X-Total-Count` igual al total de la colección (8) | Aceptado: el parámetro vacío se ignora y no filtra |
| 129 | `POST /jugadores/1` | 404 | Aceptado: se trata como ruta inexistente, sin 405 |
| 130 | `DELETE /jugadores` | 404, la colección sigue con 8 jugadores | Aceptado |

- **Corregido o rechazado:** nada en la API. Ningún caso produjo un `500`.
- **Motivo:** todas las respuestas son coherentes con el resto de las reglas y con la política de parámetros documentada en el README (`400` ante parámetros desconocidos o mal formados). Se documentan para que el comportamiento sea explícito.

## Entrada 5. Limitaciones de la batería detectadas en la revisión

- **Solicitado:** ordenar las comprobaciones "para que funcionen en secuencia con la API recién arrancada".
- **Devuelto:** una batería que cumple lo pedido, pero que **depende del estado**: los ids y los resultados esperados suponen la colección vacía al empezar y el orden exacto de ejecución.
- **Detectado:** al repetir comprobaciones sueltas con la API ya usada, los resultados cambiaron, porque la colección ya no estaba vacía (por ejemplo, `GET /jugadores/1` ya no puede dar 404 si el jugador 1 existe). No era un fallo de la API, sino de la forma de la batería.
- **Decisión:** se acepta la batería tal cual y se documenta cómo repetirla: reiniciar la API antes de empezar (el almacenamiento es solo en memoria) y ejecutar desde la comprobación 1, en orden. El caso 122 crea un jugador, por lo que no conviene repetirlo suelto.
- **Otras limitaciones aceptadas:**
  - Un error `500` no se puede provocar desde fuera sin conocer la implementación, así que el agente no lo incluyó y no se ha comprobado externamente.
  - De los mensajes de error solo se comprueba la estructura (`field` y `message`), no el texto, como pedía el contrato.
- **Motivo:** hacer la batería independiente del estado exigiría limpiar la colección entre pruebas, y el contrato no define ningún *endpoint* para ello.

## Cómo reproducir la verificación

1. `npm install` y `npm start`, para arrancar la API con la colección vacía.
2. Ejecutar los comandos de [`agents.md`](agents.md) en orden, del 1 al 130.
3. Comparar cada respuesta con el resultado esperado indicado.
4. Para repetirla, parar la API, volver a arrancarla y empezar de nuevo.


---

# Parte 2: Práctica 2

Los prompts, el contrato, la configuración y las comprobaciones están en [`agents.md`](agents.md) (Parte 2, secciones 4 a 6).

## Resumen

- **Agentes:** un *tester agent* (API con PostgreSQL, JWT y permisos) y un agente UX/UI (cliente React).
- **Cómo se usaron realmente:** los dos roles los hizo el mismo asistente (Claude) que escribió el backend y el cliente, en la misma sesión. El *tester* **no fue de caja negra en sentido estricto**: conocía el código. Las comprobaciones se escribieron a partir del contrato, pero con ese sesgo (ver entrada 6).
- **Pedido y resultado:**
  - `AI/checks/api-checks.js`: **144 comprobaciones HTTP**, todas correctas sobre la base recién sembrada (`npm run check:api`).
  - `AI/checks/ui-checks.js`: **52 comprobaciones de interfaz** con Playwright en un navegador real, todas correctas.
- **Revisión:** además de ejecutar las baterías en el entorno de desarrollo, el alumno repitió en su Mac la preparación (migraciones, seed) y el login y el listado paginado con `curl`, y arrancó el cliente.
- **Cambios en el código a raíz de la revisión:** cinco, todos en el cliente (entradas 3 a 5). En la API, ninguno.
- **Defecto introducido por el agente y detectado:** uno, el mensaje engañoso con la API caída (entrada 3).

## Entrada 1. Contrato y baterías de la API

- **Pedido:** una batería de comprobaciones HTTP a partir del contrato de P2 (auth, permisos por rol, validación, listado con `page`/`limit`/`total`, `/stats`), con SUPUESTO donde el contrato no defina.
- **Devuelto:** el script `api-checks.js` (144 comprobaciones) y cinco supuestos (`agents.md`, 4.5).
- **Comprobado:** ejecución completa con la API recién arrancada sobre un `db:seed` limpio, y a mano el login y el listado paginado con `curl` en el Mac del alumno.
- **Aceptado:** todo lo que el contrato define. Los cinco supuestos se aceptaron y se documentaron en el README (lecturas públicas, login siempre `401`, correo normalizado, parámetros inválidos → `400`).
- **Corregido o rechazado:** nada en la API.

## Entrada 2. Decisiones que el agente planteó y que tuve que cerrar

- **Pedido:** lo que el enunciado deja a criterio del equipo.
- **Decisiones:**

| Tema | Decisión | Motivo |
|---|---|---|
| ¿Lecturas públicas o autenticadas? | Públicas | Es información que cualquiera puede consultar; protege las escrituras. Así listado, total y `/stats` comparten alcance |
| Orden de errores | `401`, `404`, `403`, `400` | Mantiene el «primero 404, luego 400» de P1 y no revela datos antes de autenticar |
| Login ante un cuerpo mal formado | `401` | El enunciado dice «401 en caso contrario»; un mensaje único no revela qué correos existen |
| `offset` de P1 | `400` (parámetro desconocido) | Misma política que en P1; el contrato cambió a `page` |
| Ordenación por nombre | La marca la *collation* de PostgreSQL | En P1 era `localeCompare("es")`; documentado en `db/migration-notes.md` |

- **Rechazado:** mantener `X-Total-Count` y `offset` «por compatibilidad». Se quitaron porque el total ya va en el cuerpo y mantener dos formas de paginar complica el contrato.

## Entrada 3. Defecto introducido por el agente: mensaje engañoso con la API caída

- **Qué ocurrió:** la primera versión del cliente (`src/api.js`) trataba cualquier respuesta `5xx` como un error del servidor y mostraba «Error del servidor». Cuando la API no está arrancada, el proxy de Vite devuelve un `5xx` **sin cuerpo JSON**, y el usuario veía un error del servidor cuando en realidad la API estaba apagada.
- **Cómo se detectó:** el check de la interfaz «API caída» de `ui-checks.js` (apaga la API y comprueba el texto de la pantalla).
- **Corrección:** un `5xx` sin JSON se interpreta como falta de conexión y muestra «No se pudo conectar con el servidor. Comprueba que la API está arrancada.» El check lo vigila.
- **Commit:** [`d0a71a4`](https://github.com/pablogutierrezusamentiaga/practica1-jugadores/commit/d0a71a4ab3e3f4fab4e9144fa416f1e791b79f0b) contiene la corrección en `client/src/api.js`. El defecto se detectó y corrigió antes de subir nada, así que ningún commit publicado contiene la versión defectuosa. La comprobación que lo vigila (`AI/checks/ui-checks.js`) se añadió en el commit siguiente.

## Entrada 4. Propuestas del agente UX/UI corregidas tras revisar la integración

| Propuesta del agente | Problema al integrarla | Decisión |
|---|---|---|
| `aria-current="page"` en el texto «Página 2 de 5» de la paginación | `aria-current` indica el enlace activo de un conjunto de enlaces; aquí no hay enlaces, y un lector de pantalla lo anunciaría como un elemento actual sin sentido | **Eliminado** |
| Texto de ayuda («Entre 1 y 60 caracteres») solo visible | No estaba enlazado al control: un lector de pantalla no lo leía | **Corregido** con `aria-describedby` (error si lo hay, y si no, la ayuda) |
| Celda de acciones de la tabla con dos botones en la misma `td` | Se apilaban mal y se salían de la fila a anchos pequeños | **Corregido**: contenedor `div.acciones` |
| Chip «No» de titular | Desalineado verticalmente respecto a «Sí» | **Corregido** en `styles.css` |
| Claves de lista, estados cargando/error/vacío/éxito, `aria-invalid` y mensajes por campo | Sin problemas | **Aceptado** |

- **Comprobado:** `ui-checks.js` (52), que incluye la vista a 375 px sin desplazamiento horizontal.

## Entrada 5. Fallos de la propia batería de interfaz (no del producto)

- **Qué pasó:** varias comprobaciones fallaron al principio por errores del script, no de la aplicación: una expresión regular que daba falso positivo con «at » en un mensaje JSON, `page.check()` sobre una casilla controlada por React (se usa `click`), una carrera tras el login (se espera a que aparezca el nombre de usuario) y una prueba que creaba un jugador en la página 2 y no lo encontraba.
- **Decisión:** se corrigió el script en cada caso y no se tocó el producto. Se anota porque un resultado en verde del agente no prueba nada si la batería falla por errores propios.

## Entrada 6. Qué no demuestra esta verificación

- **Sesgo:** el agente *tester* y el autor del código son el mismo asistente. Una batería escrita por quien conoce la implementación tiende a comprobar lo que el código ya hace. Los 144 resultados correctos prueban que **el código cumple el contrato tal como yo lo entendí**, no que no haya otra lectura posible.
- **Limitaciones aceptadas:**
  - No se puede forzar un `500` desde fuera; el manejador de errores central no está probado por HTTP.
  - La batería de interfaz comprueba comportamiento y accesibilidad básica (roles, etiquetas, foco), pero no sustituye una auditoría con lector de pantalla.
  - Las baterías necesitan la base recién sembrada; no son independientes del estado.
- **Cómo cubrirlo:** repetir la verificación con un agente independiente (conversación nueva, solo el prompt y el contrato de `agents.md`, sin el código), como se explica en `agents.md`, sección 6.

## Reflexión: tiempo ahorrado y qué requiere revisión

- **Qué ahorró:** escribir y mantener 144 + 52 comprobaciones a mano habría llevado horas. Las baterías cubrieron combinaciones que se olvidan fácilmente (orden `401`/`404`/`403`/`400`, límites de `limit` y `goles`, `%` en la búsqueda, `alg: none`) y detectaron el defecto de la entrada 3 y los de accesibilidad de la entrada 4. Repetirlas tras cada cambio cuesta segundos.
- **Qué hay que revisar siempre en lo que genera un agente:**
  - Que cada resultado esperado salga del **contrato** y no de lo que hace el código.
  - Los **supuestos** (se decidieron explícitamente en las entradas 1 y 2).
  - Los atributos de accesibilidad: un `aria-*` que parece correcto puede no tener efecto (`aria-current`).
  - Que un fallo no sea del propio script (entrada 5).
- **Cambios que necesitaron revisión humana:** las decisiones de contrato de la entrada 2 y las correcciones de la entrada 4.

## Cómo reproducir la verificación de P2

Ver [`agents.md`](agents.md), sección 6: `npm run db:seed && npm start`, luego `npm run check:api` (espera `OK: 144   FALLOS: 0`) y, opcionalmente, `node AI/checks/ui-checks.js` con el cliente en marcha (espera `OK: 52   FALLOS: 0`).
