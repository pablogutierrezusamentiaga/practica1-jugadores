// Traduce entre las columnas de PostgreSQL y los nombres del contrato HTTP.
// Así la base de datos puede usar snake_case (user_id) sin que cambie lo que ve
// el cliente (propietarioId), y el contrato de P1 se conserva.

// Fila de la base de datos -> objeto del contrato HTTP
function filaAContrato(fila) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    goles: fila.goles,
    titular: fila.titular,
    posicion: fila.posicion,
    propietarioId: fila.user_id,
  };
}

module.exports = { filaAContrato };
