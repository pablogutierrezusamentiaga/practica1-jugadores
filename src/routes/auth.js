const express = require("express");
const { createAuthController } = require("../controllers/authController");
const { validarCuerpo } = require("../middleware/validate");
const { registroSchema, loginSchema } = require("../schemas/authSchemas");

function createAuthRouter({ usersModel, jwtSecret, jwtExpiresIn }) {
  const router = express.Router();
  const controlador = createAuthController({ usersModel, jwtSecret, jwtExpiresIn });

  router.post("/register", validarCuerpo(registroSchema), controlador.registrar);
  router.post("/login", validarCuerpo(loginSchema), controlador.login);

  return router;
}

module.exports = { createAuthRouter };
