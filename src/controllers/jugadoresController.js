const { filaAContrato } = require("../mappers/jugadorMapper");
const { leerId } = require("../middleware/auth");

// Controlador HTTP de jugadores. Recibe el modelo por inyección y nunca toca
// SQL: la validación ya la hizo el middleware (req.datos, req.consulta) y los
// permisos los comprobó cargarJugador (req.jugador).
function createJugadoresController({ jugadoresModel }) {
  // GET /jugadores?search=&titular=&posicion=&propietario=&sort=&order=&page=&limit=
  // Lectura pública. Devuelve { page, limit, total, items }; total es el del
  // conjunto filtrado, antes de paginar.
  async function listar(req, res) {
    const { propietario, ...filtros } = req.consulta;
    const { items, total } = await jugadoresModel.listar({
      ...filtros,
      propietarioId: propietario,
    });
    return res.status(200).json({
      page: req.consulta.page,
      limit: req.consulta.limit,
      total,
      items: items.map(filaAContrato),
    });
  }

  // GET /jugadores/stats (lectura pública, mismo alcance que el listado)
  async function estadisticas(req, res) {
    return res.status(200).json(await jugadoresModel.estadisticas());
  }

  // GET /jugadores/:id (lectura pública)
  async function obtener(req, res) {
    const id = leerId(req.params.id);
    const jugador = id === null ? null : await jugadoresModel.obtener(id);
    if (!jugador) return res.status(404).json({ error: "Jugador no encontrado" });
    return res.status(200).json(filaAContrato(jugador));
  }

  // POST /jugadores: el propietario es siempre el usuario autenticado
  async function crear(req, res) {
    const jugador = await jugadoresModel.crear(req.datos, req.usuario.id);
    return res.status(201).location(`/jugadores/${jugador.id}`).json(filaAContrato(jugador));
  }

  // PUT /jugadores/:id (sustitución completa)
  async function reemplazar(req, res) {
    const jugador = await jugadoresModel.reemplazar(req.jugador.id, req.datos);
    return res.status(200).json(filaAContrato(jugador));
  }

  // PATCH /jugadores/:id (actualización parcial)
  async function actualizar(req, res) {
    const jugador = await jugadoresModel.actualizar(req.jugador.id, req.datos);
    return res.status(200).json(filaAContrato(jugador));
  }

  // DELETE /jugadores/:id
  async function eliminar(req, res) {
    await jugadoresModel.eliminar(req.jugador.id);
    return res.status(204).send();
  }

  return { listar, estadisticas, obtener, crear, reemplazar, actualizar, eliminar };
}

module.exports = { createJugadoresController };
