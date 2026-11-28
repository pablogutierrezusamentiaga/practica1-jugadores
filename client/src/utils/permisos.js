// Solo para decidir qué botones se muestran. La autorización real la hace
// siempre el servidor (403 si el jugador es ajeno y el usuario no es admin).
export function puedeModificar(user, jugador) {
  if (!user || !jugador) return false;
  return user.role === "admin" || jugador.propietarioId === user.id;
}
