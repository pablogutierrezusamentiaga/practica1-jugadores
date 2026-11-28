const bcrypt = require("bcryptjs");
const { firmarToken } = require("../auth/tokens");

// Coste de bcrypt: el enunciado pide 10 como mínimo
const COSTE_BCRYPT = 10;

// Hash de relleno: si el correo no existe se compara igualmente contra él,
// para que login tarde lo mismo con un correo existente que con uno inexistente.
const HASH_RELLENO = bcrypt.hashSync("relleno-sin-uso", COSTE_BCRYPT);

function createAuthController({ usersModel, jwtSecret, jwtExpiresIn }) {
  // POST /auth/register -> 201 { id, email } | 400 validación | 409 correo duplicado
  // Siempre crea usuarios ordinarios: el rol no se puede elegir desde el cliente.
  async function registrar(req, res) {
    const { email, password } = req.datos;
    const passwordHash = await bcrypt.hash(password, COSTE_BCRYPT);

    try {
      const usuario = await usersModel.crear({ email, passwordHash });
      return res.status(201).json({ id: usuario.id, email: usuario.email });
    } catch (err) {
      // 23505 = violación de la restricción UNIQUE (correo ya registrado)
      if (err.code === "23505") {
        return res.status(409).json({ error: "Ya existe un usuario con ese correo" });
      }
      throw err;
    }
  }

  // POST /auth/login -> 200 { token, user } | 401 credenciales no válidas
  async function login(req, res) {
    const { email, password } = req.datos;
    const usuario = await usersModel.buscarPorEmail(email.trim().toLowerCase());

    const correcta = await bcrypt.compare(password, usuario ? usuario.password_hash : HASH_RELLENO);
    if (!usuario || !correcta) {
      return res.status(401).json({ error: "Credenciales no válidas" });
    }

    const token = firmarToken(usuario, { secret: jwtSecret, expiresIn: jwtExpiresIn });
    return res.status(200).json({
      token,
      user: { id: usuario.id, email: usuario.email, role: usuario.role },
    });
  }

  return { registrar, login };
}

module.exports = { createAuthController };
