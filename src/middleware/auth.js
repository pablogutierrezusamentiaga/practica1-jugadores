const { verificarToken } = require("../auth/tokens");

// Verifica el JWT recibido como "Authorization: Bearer <token>".
// Sin token, o con un token inválido o caducado, responde 401.
// Si es válido, deja la identidad en req.usuario = { id, email, role }.
function crearAutenticar({ jwtSecret }) {
  return function autenticar(req, res, next) {
    const cabecera = req.get("Authorization") || "";
    const coincidencia = /^Bearer (\S+)$/i.exec(cabecera);
    const usuario = coincidencia ? verificarToken(coincidencia[1], jwtSecret) : null;

    if (!usuario) {
      res.set("WWW-Authenticate", "Bearer");
      return res.status(401).json({ error: "Autenticación requerida" });
    }
    req.usuario = usuario;
    return next();
  };
}

// Convierte el :id de la ruta en entero positivo, o null (así "abc", "0" o "1.5" dan 404)
function leerId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Para PUT, PATCH y DELETE de /jugadores/:id. Debe ir después de autenticar.
//   - id inexistente           -> 404
//   - ni propietario ni admin  -> 403
// El propietario se determina siempre a partir de la identidad autenticada
// (req.usuario), nunca de datos enviados por el cliente.
function crearCargarJugador({ jugadoresModel }) {
  return async function cargarJugador(req, res, next) {
    const id = leerId(req.params.id);
    const jugador = id === null ? null : await jugadoresModel.obtener(id);
    if (!jugador) return res.status(404).json({ error: "Jugador no encontrado" });

    const esAdmin = req.usuario.role === "admin";
    if (!esAdmin && jugador.user_id !== req.usuario.id) {
      return res.status(403).json({ error: "No tienes permiso para modificar este jugador" });
    }
    req.jugador = jugador;
    return next();
  };
}

module.exports = { crearAutenticar, crearCargarJugador, leerId };
