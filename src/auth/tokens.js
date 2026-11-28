const jwt = require("jsonwebtoken");

const ALGORITMO = "HS256";

// El token lleva el id del usuario en "sub", y su correo y rol como datos
function firmarToken(usuario, { secret, expiresIn }) {
  return jwt.sign({ email: usuario.email, role: usuario.role }, secret, {
    algorithm: ALGORITMO,
    subject: String(usuario.id),
    expiresIn,
  });
}

// Devuelve { id, email, role } o null si el token no es válido o ha caducado
function verificarToken(token, secret) {
  try {
    const payload = jwt.verify(token, secret, { algorithms: [ALGORITMO] });
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || id <= 0) return null;
    return { id, email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

module.exports = { firmarToken, verificarToken };
