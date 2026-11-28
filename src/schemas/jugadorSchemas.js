// Esquemas Zod del recurso jugadores. Las reglas son las de P1:
// - POST y PUT usan crearJugadorSchema (validación completa, con valores por defecto).
// - PATCH usa actualizarJugadorSchema (solo los campos enviados, al menos uno).
// - Los campos desconocidos (y el id o el propietario enviados por el cliente) se descartan.
// - No hay conversión de tipos: "10" no es un entero, "true" no es un booleano.
const { z } = require("zod");
const { POSICIONES } = require("../models/jugadoresModel");

const MSG_POSICION = `La posición debe ser una de: ${POSICIONES.join(", ")}`;

// Si el campo no llega, mensaje de "obligatorio"; si llega con otro tipo, el de tipo
const obligatorio = (faltante, invalido) => ({
  error: (issue) => (issue.input === undefined ? faltante : invalido),
});

const nombre = z
  .string(obligatorio("El nombre es obligatorio", "El nombre debe ser un texto no vacío"))
  .trim()
  .min(1, "El nombre debe ser un texto no vacío")
  .max(60, "El nombre no puede superar 60 caracteres");

const goles = z
  .number("Los goles deben ser un entero entre 0 y 100")
  .int("Los goles deben ser un entero entre 0 y 100")
  .min(0, "Los goles deben ser un entero entre 0 y 100")
  .max(100, "Los goles deben ser un entero entre 0 y 100");

const titular = z.boolean("El campo titular debe ser true o false");

const posicion = z.enum(POSICIONES, obligatorio("La posición es obligatoria", MSG_POSICION));

// POST y PUT: nombre y posicion obligatorios; goles=0 y titular=false por defecto
const crearJugadorSchema = z.object({
  nombre,
  goles: goles.default(0),
  titular: titular.default(false),
  posicion,
});

// PATCH: cualquier subconjunto de campos, sin valores por defecto, y al menos uno
const actualizarJugadorSchema = z
  .object({
    nombre: nombre.optional(),
    goles: goles.optional(),
    titular: titular.optional(),
    posicion: posicion.optional(),
  })
  .refine((datos) => Object.keys(datos).length > 0, {
    message: "Debes enviar al menos un campo para actualizar",
    path: ["body"],
  });

// Parámetros de consulta de GET /jugadores. strictObject: cualquier parámetro
// que no esté aquí es un error (400). Llegan como texto, así que se convierten
// de forma explícita (solo dígitos para los enteros).
const entero = (campo, min, max) =>
  z
    .string(`${campo} debe ser un entero entre ${min} y ${max}`)
    .regex(/^\d+$/, `${campo} debe ser un entero entre ${min} y ${max}`)
    .transform(Number)
    .pipe(z.number().min(min, `${campo} debe ser un entero entre ${min} y ${max}`).max(max, `${campo} debe ser un entero entre ${min} y ${max}`));

const consultaJugadoresSchema = z.strictObject(
  {
    // search vacío se ignora
    search: z
      .string("search debe ser un texto")
      .trim()
      .transform((valor) => valor || undefined)
      .optional(),
    titular: z
      .enum(["true", "false"], "titular debe ser true o false")
      .transform((valor) => valor === "true")
      .optional(),
    posicion: z.enum(POSICIONES, MSG_POSICION).optional(),
    sort: z.enum(["nombre", "goles"], "sort debe ser nombre o goles").optional(),
    order: z.enum(["asc", "desc"], "order debe ser asc o desc").default("asc"),
    page: entero("page", 1, 1000000).default(1),
    limit: entero("limit", 1, 100).default(10),
    // Filtra por propietario (id de usuario)
    propietario: entero("propietario", 1, 2147483647).optional(),
  },
  { error: "Parámetro de consulta desconocido" }
);

module.exports = { crearJugadorSchema, actualizarJugadorSchema, consultaJugadoresSchema };
