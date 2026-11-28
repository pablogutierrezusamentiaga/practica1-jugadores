// Acceso a datos de jugadores. Recibe la base de datos por inyección: cualquier
// objeto con un método query(texto, parametros) que devuelva { rows } (por
// ejemplo, un Pool de pg o un doble de prueba).
// Todos los valores viajan como parámetros ($1, $2...): nunca se concatenan.
// Las filas se devuelven tal cual están en la base (user_id, no propietarioId);
// la traducción al contrato HTTP la hace src/mappers/jugadorMapper.js.

const POSICIONES = ["portero", "defensa", "centrocampista", "delantero"];

// Lista blanca de columnas admitidas para ordenar: el nombre que llega por la
// URL se traduce a una columna conocida, nunca se escribe directamente en el SQL.
const COLUMNAS_ORDEN = { nombre: "nombre", goles: "goles" };
const DIRECCIONES = { asc: "ASC", desc: "DESC" };

// Columnas que se pueden actualizar con PATCH
const COLUMNAS_EDITABLES = ["nombre", "goles", "titular", "posicion"];

const COLUMNAS = "id, user_id, nombre, goles, titular, posicion";

// Escapa % y _ para que la búsqueda trate el texto como literal en ILIKE
function escaparLike(texto) {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function createJugadoresModel(db) {
  // GET /jugadores: búsqueda, filtros, orden y paginación ejecutados en PostgreSQL.
  // Con propietarioId devuelve solo los jugadores de ese usuario (consulta por propietario).
  async function listar({
    search,
    titular,
    posicion,
    propietarioId,
    sort,
    order = "asc",
    page = 1,
    limit = 10,
  }) {
    const condiciones = [];
    const params = [];
    const anadir = (sql, valor) => {
      params.push(valor);
      condiciones.push(sql.replace("?", `$${params.length}`));
    };

    if (search) anadir("nombre ILIKE ?", `%${escaparLike(search)}%`);
    if (titular !== undefined) anadir("titular = ?", titular);
    if (posicion) anadir("posicion = ?", posicion);
    if (propietarioId !== undefined) anadir("user_id = ?", propietarioId);

    const where = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
    const columna = COLUMNAS_ORDEN[sort];
    const direccion = DIRECCIONES[order] || "ASC";
    // El id desempata para que la paginación sea estable
    const orderBy = columna ? `ORDER BY ${columna} ${direccion}, id ASC` : "ORDER BY id ASC";

    const paramsPagina = [...params, limit, (page - 1) * limit];
    const [filas, conteo] = await Promise.all([
      db.query(
        `SELECT ${COLUMNAS} FROM jugadores ${where} ${orderBy} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        paramsPagina
      ),
      db.query(`SELECT count(*)::int AS total FROM jugadores ${where}`, params),
    ]);

    // El total se calcula con los mismos filtros, antes de paginar
    return { items: filas.rows, total: conteo.rows[0].total };
  }

  async function obtener(id) {
    const { rows } = await db.query(`SELECT ${COLUMNAS} FROM jugadores WHERE id = $1`, [id]);
    return rows[0] || null;
  }

  async function crear({ nombre, goles, titular, posicion }, propietarioId) {
    const { rows } = await db.query(
      `INSERT INTO jugadores (user_id, nombre, goles, titular, posicion)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNAS}`,
      [propietarioId, nombre, goles, titular, posicion]
    );
    return rows[0];
  }

  // PUT: sustituye los cuatro campos; el propietario no cambia
  async function reemplazar(id, { nombre, goles, titular, posicion }) {
    const { rows } = await db.query(
      `UPDATE jugadores SET nombre = $1, goles = $2, titular = $3, posicion = $4
       WHERE id = $5 RETURNING ${COLUMNAS}`,
      [nombre, goles, titular, posicion, id]
    );
    return rows[0] || null;
  }

  // PATCH: solo cambia las columnas recibidas (las que están en la lista blanca)
  async function actualizar(id, cambios) {
    const columnas = Object.keys(cambios).filter((c) => COLUMNAS_EDITABLES.includes(c));
    if (columnas.length === 0) return obtener(id);

    const asignaciones = columnas.map((c, i) => `${c} = $${i + 1}`);
    const params = [...columnas.map((c) => cambios[c]), id];
    const { rows } = await db.query(
      `UPDATE jugadores SET ${asignaciones.join(", ")} WHERE id = $${params.length} RETURNING ${COLUMNAS}`,
      params
    );
    return rows[0] || null;
  }

  async function eliminar(id) {
    const { rowCount } = await db.query("DELETE FROM jugadores WHERE id = $1", [id]);
    return rowCount > 0;
  }

  // GET /jugadores/stats: consulta agregada, calculada en PostgreSQL en cada petición.
  async function estadisticas() {
    const [resumen, porPosicion] = await Promise.all([
      db.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE titular)::int AS titulares,
                COALESCE(round(avg(goles), 2), 0)::float8 AS media_goles
         FROM jugadores`
      ),
      // LEFT JOIN desde la lista de posiciones para que salgan también las que tienen 0
      db.query(
        `SELECT p.posicion, count(j.id)::int AS total
         FROM unnest($1::text[]) AS p (posicion)
         LEFT JOIN jugadores j ON j.posicion = p.posicion
         GROUP BY p.posicion`,
        [POSICIONES]
      ),
    ]);

    const posiciones = {};
    for (const posicion of POSICIONES) posiciones[posicion] = 0;
    for (const fila of porPosicion.rows) posiciones[fila.posicion] = fila.total;

    const fila = resumen.rows[0];
    return {
      total: fila.total,
      titulares: fila.titulares,
      mediaGoles: fila.media_goles,
      porPosicion: posiciones,
    };
  }

  return { listar, obtener, crear, reemplazar, actualizar, eliminar, estadisticas };
}

module.exports = { createJugadoresModel, POSICIONES };
