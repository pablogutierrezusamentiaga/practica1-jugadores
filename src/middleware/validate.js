// Middleware de validación reutilizable con Zod.
//   validarCuerpo(schema)   -> deja los datos limpios en req.datos
//   validarConsulta(schema) -> deja los parámetros limpios en req.consulta
// Si hay errores responde 400 con { errors: [{ field, message }] }, con todas
// las incidencias a la vez. (En Express 5 req.query es de solo lectura, por eso
// el resultado va a req.consulta.)

function esObjetoPlano(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

// Convierte las incidencias de Zod al formato del contrato { field, message }
function aIncidencias(error) {
  const incidencias = [];
  for (const issue of error.issues) {
    if (issue.code === "unrecognized_keys") {
      for (const clave of issue.keys) {
        incidencias.push({ field: clave, message: issue.message });
      }
    } else {
      incidencias.push({ field: issue.path.join(".") || "body", message: issue.message });
    }
  }
  return incidencias;
}

function validarCuerpo(schema) {
  return (req, res, next) => {
    // Un cuerpo ausente, un array o un valor que no es objeto se trata como {}
    const entrada = esObjetoPlano(req.body) ? req.body : {};
    const resultado = schema.safeParse(entrada);
    if (!resultado.success) {
      return res.status(400).json({ errors: aIncidencias(resultado.error) });
    }
    req.datos = resultado.data;
    return next();
  };
}

function validarConsulta(schema) {
  return (req, res, next) => {
    const resultado = schema.safeParse(req.query);
    if (!resultado.success) {
      return res.status(400).json({ errors: aIncidencias(resultado.error) });
    }
    req.consulta = resultado.data;
    return next();
  };
}

module.exports = { validarCuerpo, validarConsulta };
