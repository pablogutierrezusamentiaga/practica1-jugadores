import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { ErrorApi, peticion } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { puedeModificar } from "../utils/permisos.js";
import { Aviso, Cargando, ErrorMensaje } from "../components/Estado.jsx";

const ETIQUETA_POSICION = {
  portero: "Portero",
  defensa: "Defensa",
  centrocampista: "Centrocampista",
  delantero: "Delantero",
};

export default function DetallePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [aviso, setAviso] = useState(location.state?.mensaje ?? null);
  const [errorBorrado, setErrorBorrado] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  // La ruta incluye el id: al navegar de un jugador a otro, el hook vuelve a consultar
  const { data: jugador, loading, error, recargar } = useApi(`/jugadores/${id}`);

  async function eliminar() {
    if (!window.confirm(`¿Eliminar a ${jugador.nombre}? Esta acción no se puede deshacer.`)) return;
    setErrorBorrado(null);
    setEliminando(true);
    try {
      await peticion(`/jugadores/${jugador.id}`, { method: "DELETE" });
      navigate("/", { state: { mensaje: `Jugador «${jugador.nombre}» eliminado.` } });
    } catch (err) {
      setErrorBorrado(err instanceof ErrorApi ? err.message : "No se pudo eliminar el jugador.");
      setEliminando(false);
    }
  }

  if (loading) return <Cargando texto="Cargando jugador…" />;

  if (error) {
    return (
      <>
        <ErrorMensaje error={error} onReintentar={error.estado === 404 ? undefined : recargar} />
        <p>
          <Link to="/">← Volver a la plantilla</Link>
        </p>
      </>
    );
  }

  return (
    <article className="detalle">
      <p>
        <Link to="/">← Volver a la plantilla</Link>
      </p>
      {aviso && <Aviso onCerrar={() => setAviso(null)}>{aviso}</Aviso>}
      {errorBorrado && (
        <Aviso tipo="error" onCerrar={() => setErrorBorrado(null)}>
          {errorBorrado}
        </Aviso>
      )}

      <h1>{jugador.nombre}</h1>
      <dl className="detalle__datos">
        <div>
          <dt>Posición</dt>
          <dd>{ETIQUETA_POSICION[jugador.posicion] ?? jugador.posicion}</dd>
        </div>
        <div>
          <dt>Goles</dt>
          <dd>{jugador.goles}</dd>
        </div>
        <div>
          <dt>Titular</dt>
          <dd>{jugador.titular ? "Sí" : "No"}</dd>
        </div>
        <div>
          <dt>Propietario (id de usuario)</dt>
          <dd>{jugador.propietarioId}</dd>
        </div>
      </dl>

      {puedeModificar(user, jugador) && (
        <div className="detalle__acciones">
          <Link to={`/jugadores/${jugador.id}/editar`} className="boton">
            Editar
          </Link>
          <button type="button" className="boton boton--peligro" onClick={eliminar} disabled={eliminando}>
            {eliminando ? "Eliminando…" : "Eliminar"}
          </button>
        </div>
      )}
    </article>
  );
}
