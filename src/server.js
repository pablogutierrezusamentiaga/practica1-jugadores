require("dotenv").config({ quiet: true });
const { Pool } = require("pg");
const { createApp } = require("./app");
const { createJugadoresModel } = require("./models/jugadoresModel");
const { createUsersModel } = require("./models/usersModel");

const { DATABASE_URL, JWT_SECRET, JWT_EXPIRES_IN } = process.env;
const PORT = process.env.PORT || 3000;

if (!DATABASE_URL || !JWT_SECRET) {
  console.error("Faltan variables de entorno: DATABASE_URL y JWT_SECRET (copia .env.example a .env).");
  process.exit(1);
}

// La base de datos se crea aquí y se inyecta en los modelos
const pool = new Pool({ connectionString: DATABASE_URL });
const app = createApp({
  jugadoresModel: createJugadoresModel(pool),
  usersModel: createUsersModel(pool),
  jwtSecret: JWT_SECRET,
  jwtExpiresIn: JWT_EXPIRES_IN || "2h",
});

const server = app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);
});

// Cierre ordenado: termina las peticiones en curso y cierra el pool de conexiones
function cerrar() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on("SIGINT", cerrar);
process.on("SIGTERM", cerrar);
