const express = require("express");
const { createJugadoresController } = require("../controllers/jugadoresController");
const { crearAutenticar, crearCargarJugador } = require("../middleware/auth");
const { validarCuerpo, validarConsulta } = require("../middleware/validate");
const {
  crearJugadorSchema,
  actualizarJugadorSchema,
  consultaJugadoresSchema,
} = require("../schemas/jugadorSchemas");

// Las lecturas son públicas. Todas las escrituras exigen un JWT válido.
// Orden de comprobaciones en PUT, PATCH y DELETE:
//   401 (sin token) -> 404 (no existe) -> 403 (no es tuyo) -> 400 (cuerpo inválido)
function createJugadoresRouter({ jugadoresModel, jwtSecret }) {
  const router = express.Router();
  const controlador = createJugadoresController({ jugadoresModel });
  const autenticar = crearAutenticar({ jwtSecret });
  const cargarJugador = crearCargarJugador({ jugadoresModel });

  router.get("/", validarConsulta(consultaJugadoresSchema), controlador.listar);
  router.get("/stats", controlador.estadisticas); // antes de /:id, o "stats" se leería como un id
  router.get("/:id", controlador.obtener);

  router.post("/", autenticar, validarCuerpo(crearJugadorSchema), controlador.crear);
  router.put("/:id", autenticar, cargarJugador, validarCuerpo(crearJugadorSchema), controlador.reemplazar);
  router.patch("/:id", autenticar, cargarJugador, validarCuerpo(actualizarJugadorSchema), controlador.actualizar);
  router.delete("/:id", autenticar, cargarJugador, controlador.eliminar);

  return router;
}

module.exports = { createJugadoresRouter };
