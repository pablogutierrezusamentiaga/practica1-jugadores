import { Link } from "react-router-dom";
import { puedeModificar } from "../utils/permisos.js";

const ETIQUETA_POSICION = {
  portero: "Portero",
  defensa: "Defensa",
  centrocampista: "Centrocampista",
  delantero: "Delantero",
};

export default function TablaJugadores({ jugadores, user, onEliminar, eliminandoId }) {
  return (
    <div className="tabla-contenedor">
      <table className="tabla">
        <caption className="solo-lectores">Jugadores de la plantilla</caption>
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col">Posición</th>
            <th scope="col" className="num">
              Goles
            </th>
            <th scope="col">Titular</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {jugadores.map((jugador) => (
            <tr key={jugador.id}>
              <th scope="row">
                <Link to={`/jugadores/${jugador.id}`}>{jugador.nombre}</Link>
              </th>
              <td>{ETIQUETA_POSICION[jugador.posicion] ?? jugador.posicion}</td>
              <td className="num">{jugador.goles}</td>
              <td>{jugador.titular ? <span className="etiqueta etiqueta--si">Sí</span> : <span className="etiqueta">No</span>}</td>
              <td>
                <div className="acciones">
                <Link to={`/jugadores/${jugador.id}`} className="boton boton--pequeno boton--secundario">
                  Ver
                </Link>
                {puedeModificar(user, jugador) && (
                  <>
                    <Link to={`/jugadores/${jugador.id}/editar`} className="boton boton--pequeno boton--secundario">
                      Editar
                    </Link>
                    <button
                      type="button"
                      className="boton boton--pequeno boton--peligro"
                      onClick={() => onEliminar(jugador)}
                      disabled={eliminandoId === jugador.id}
                      aria-label={`Eliminar a ${jugador.nombre}`}
                    >
                      {eliminandoId === jugador.id ? "Eliminando…" : "Eliminar"}
                    </button>
                  </>
                )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
