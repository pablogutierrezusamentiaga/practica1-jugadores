// Carga los datos iniciales de db/seed.sql (vacía users y jugadores antes).
// Uso: npm run db:seed
require("dotenv").config({ quiet: true });
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL (copia .env.example a .env y ajústala).");
    process.exit(1);
  }
  const sql = fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");
    const { rows } = await client.query(
      "SELECT (SELECT count(*) FROM users)::int AS usuarios, (SELECT count(*) FROM jugadores)::int AS jugadores"
    );
    console.log(`Datos iniciales cargados: ${rows[0].usuarios} usuarios y ${rows[0].jugadores} jugadores.`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(`No se pudieron cargar los datos iniciales: ${err.message}`);
  process.exit(1);
});
