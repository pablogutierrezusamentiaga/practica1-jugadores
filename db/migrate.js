// Aplica las migraciones SQL numeradas de db/migrations/ que aún no se hayan
// ejecutado. Guarda cuáles se aplicaron en la tabla schema_migrations.
// Uso: npm run db:migrate
require("dotenv").config({ quiet: true });
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const DIRECTORIO = path.join(__dirname, "migrations");

async function migrar(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const aplicadas = new Set(
    (await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name)
  );

  const archivos = fs
    .readdirSync(DIRECTORIO)
    .filter((f) => /^\d+_.+\.sql$/.test(f))
    .sort();

  let nuevas = 0;
  for (const archivo of archivos) {
    if (aplicadas.has(archivo)) continue;
    const sql = fs.readFileSync(path.join(DIRECTORIO, archivo), "utf8");
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [archivo]);
      await client.query("COMMIT");
      console.log(`Migración aplicada: ${archivo}`);
      nuevas++;
    } catch (err) {
      await client.query("ROLLBACK");
      throw new Error(`Falló la migración ${archivo}: ${err.message}`);
    }
  }
  if (nuevas === 0) console.log("No hay migraciones pendientes.");
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL (copia .env.example a .env y ajústala).");
    process.exit(1);
  }
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await migrar(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
