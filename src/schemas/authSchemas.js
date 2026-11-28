const { z } = require("zod");

// Registro: el correo se normaliza (sin espacios, en minúsculas) y la contraseña
// debe tener entre 8 y 72 caracteres (bcrypt solo usa los 72 primeros bytes).
const registroSchema = z.object({
  email: z
    .string({
      error: (issue) => (issue.input === undefined ? "El correo es obligatorio" : "El correo debe ser un texto"),
    })
    .trim()
    .toLowerCase()
    .pipe(z.email("El correo no tiene un formato válido").max(255, "El correo no puede superar 255 caracteres")),
  password: z
    .string({
      error: (issue) =>
        issue.input === undefined ? "La contraseña es obligatoria" : "La contraseña debe ser un texto",
    })
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(72, "La contraseña no puede superar 72 caracteres"),
});

// Login: nunca falla la validación. Un cuerpo incompleto o con tipos erróneos
// simplemente no coincide con ninguna credencial y el controlador responde 401.
const loginSchema = z.object({
  email: z.string().catch(""),
  password: z.string().catch(""),
});

module.exports = { registroSchema, loginSchema };
