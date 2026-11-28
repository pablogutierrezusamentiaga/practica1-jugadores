const express = require("express");
const logger = require("./middleware/logger");
const { createAuthRouter } = require("./routes/auth");
const { createJugadoresRouter } = require("./routes/jugadores");

// Construye la aplicación con sus dependencias inyectadas (modelos y secreto
// JWT) y la devuelve sin arrancarla, para poder probarla sin abrir un puerto.
function createApp({ jugadoresModel, usersModel, jwtSecret, jwtExpiresIn = "2h" }) {
  const app = express();

  app.use(express.json());
  app.use(logger);

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/auth", createAuthRouter({ usersModel, jwtSecret, jwtExpiresIn }));
  app.use("/jugadores", createJugadoresRouter({ jugadoresModel, jwtSecret }));

  // 404 en JSON para rutas no encontradas (antes del error handler)
  app.use((req, res) => {
    res.status(404).json({ error: "Ruta no encontrada" });
  });

  // Error handler centralizado: siempre el último, con 4 argumentos.
  // Los errores inesperados (500) se registran en el servidor, pero al cliente
  // solo le llega un mensaje genérico, nunca trazas.
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status === 500) console.error(err);
    res.status(status).json({
      error: status === 500 ? "Error interno del servidor" : err.message,
    });
  });

  return app;
}

module.exports = { createApp };
