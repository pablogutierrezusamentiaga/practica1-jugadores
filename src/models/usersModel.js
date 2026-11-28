// Acceso a datos de usuarios. Misma idea que jugadoresModel: la base de datos
// se inyecta y todos los valores viajan como parámetros.

function createUsersModel(db) {
  // Si el correo ya existe, PostgreSQL lanza un error con code "23505" (violación
  // de unicidad); lo gestiona el controlador y responde 409.
  async function crear({ email, passwordHash }) {
    const { rows } = await db.query(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2)
       RETURNING id, email, role, created_at`,
      [email, passwordHash]
    );
    return rows[0];
  }

  // Incluye password_hash: solo para comprobar credenciales en el login
  async function buscarPorEmail(email) {
    const { rows } = await db.query(
      "SELECT id, email, password_hash, role, created_at FROM users WHERE email = $1",
      [email]
    );
    return rows[0] || null;
  }

  async function buscarPorId(id) {
    const { rows } = await db.query(
      "SELECT id, email, role, created_at FROM users WHERE id = $1",
      [id]
    );
    return rows[0] || null;
  }

  return { crear, buscarPorEmail, buscarPorId };
}

module.exports = { createUsersModel };
