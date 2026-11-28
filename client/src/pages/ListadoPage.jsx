import { useCallback, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { ErrorApi, peticion } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import FiltrosJugadores from "../components/FiltrosJugadores.jsx";
import Paginacion from "../components/Paginacion.jsx";
import StatsPanel from "../components/StatsPanel.jsx";
import TablaJugadores from "../components/TablaJugadores.jsx";
import { Aviso, Cargando, ErrorMensaje, Vacio } from "../components/Estado.jsx";

const LIMITE_POR_DEFECTO = "10";

// Los filtros viven en la URL (?search=&posicion=&page=...): así se conservan al
// recargar o compartir el enlace, y el botón "atrás" del navegador funciona.
export default function ListadoPage() {
  const { user } = useAuth();
  const location = useLocation();
  const [params, setParams] = useSearchParams();

  const [aviso, setAviso] = useState(location.state?.mensaje ?? null);
  const [errorBorrado, setErrorBorrado] = useState(null);
  const [eliminandoId, setEliminandoId] = useState(null);
  const [claveStats, setClaveStats] = useState(0);

  const filtros = {
    search: params.get("search") ?? "",
    posicion: params.get("posicion") ?? "",
    titular: params.get("titular") ?? "",
    orden: params.get("orden") ?? "",
    limit: params.get("limit") ?? LIMITE_POR_DEFECTO,
    soloMios: params.get("propietario") !== null,
  };
  const page = Math.max(1, Number(params.get("page")) || 1);
  const hayFiltros = Boolean(
    filtros.search || filtros.posicion || filtros.titular || filtros.orden || filtros.soloMios
  );

  // Cambia uno o varios filtros y vuelve a la página 1 (salvo que se cambie solo la página)
  const cambiarFiltros = useCallback(
    (cambios) => {
      setParams(
        (anteriores) => {
          const siguientes = new URLSearchParams(anteriores);
          for (const [clave, valor] of Object.entries(cambios)) {
            if (clave === "soloMios") {
              if (valor && user) siguientes.set("propietario", String(user.id));
              else siguientes.delete("propietario");
            } else if (valor === "" || valor === null || valor === undefined) {
              siguientes.delete(clave);
            } else {
              siguientes.set(clave, String(valor));
            }
          }
          if (!("page" in cambios)) siguientes.delete("page");
          return siguientes;
        },
        { replace: true }
      );
    },
    [setParams, user]
  );

  function limpiarFiltros() {
    setParams({}, { replace: true });
  }

  // Ruta de la API: el servidor aplica búsqueda, filtros, orden y paginación
  const consulta = new URLSearchParams();
  if (filtros.search) consulta.set("search", filtros.search);
  if (filtros.posicion) consulta.set("posicion", filtros.posicion);
  if (filtros.titular) consulta.set("titular", filtros.titular);
  if (filtros.orden) {
    const [sort, order] = filtros.orden.split(":");
    consulta.set("sort", sort);
    if (order) consulta.set("order", order);
  }
  if (params.get("propietario") !== null) consulta.set("propietario", params.get("propietario"));
  consulta.set("page", String(page));
  consulta.set("limit", filtros.limit);

  const { data, loading, error, recargar } = useApi(`/jugadores?${consulta.toString()}`);

  async function eliminar(jugador) {
    if (!window.confirm(`¿Eliminar a ${jugador.nombre}? Esta acción no se puede deshacer.`)) return;
    setErrorBorrado(null);
    setAviso(null);
    setEliminandoId(jugador.id);
    try {
      await peticion(`/jugadores/${jugador.id}`, { method: "DELETE" });
      setAviso(`Jugador «${jugador.nombre}» eliminado.`);
      setClaveStats((c) => c + 1);
      // Si era el último de la página, retrocede una página
      if (data.items.length === 1 && page > 1) cambiarFiltros({ page: page - 1 });
      else recargar();
    } catch (err) {
      setErrorBorrado(err instanceof ErrorApi ? err.message : "No se pudo eliminar el jugador.");
    } finally {
      setEliminandoId(null);
    }
  }

  return (
    <>
      <div className="titulo-pagina">
        <h1>Plantilla del Racing</h1>
        {user && (
          <Link to="/jugadores/nuevo" className="boton">
            Nuevo jugador
          </Link>
        )}
      </div>

      {aviso && <Aviso onCerrar={() => setAviso(null)}>{aviso}</Aviso>}
      {errorBorrado && (
        <Aviso tipo="error" onCerrar={() => setErrorBorrado(null)}>
          {errorBorrado}
        </Aviso>
      )}

      <StatsPanel key={claveStats} />

      <FiltrosJugadores
        filtros={filtros}
        onCambiar={cambiarFiltros}
        onLimpiar={limpiarFiltros}
        hayFiltros={hayFiltros}
        puedeFiltrarPropios={Boolean(user)}
      />

      {loading && !data && <Cargando texto="Cargando jugadores…" />}
      {error && <ErrorMensaje error={error} onReintentar={recargar} />}

      {data && (
        <div aria-busy={loading}>
          {data.items.length === 0 ? (
            data.total === 0 && !hayFiltros ? (
              <Vacio titulo="Todavía no hay jugadores.">
                {user && (
                  <Link to="/jugadores/nuevo" className="boton">
                    Añadir el primero
                  </Link>
                )}
              </Vacio>
            ) : data.total === 0 ? (
              <Vacio titulo="Ningún jugador coincide con los filtros.">
                <button type="button" className="boton boton--secundario" onClick={limpiarFiltros}>
                  Limpiar filtros
                </button>
              </Vacio>
            ) : (
              <Vacio titulo="Esta página no tiene jugadores.">
                <button type="button" className="boton boton--secundario" onClick={() => cambiarFiltros({ page: 1 })}>
                  Volver a la primera página
                </button>
              </Vacio>
            )
          ) : (
            <TablaJugadores jugadores={data.items} user={user} onEliminar={eliminar} eliminandoId={eliminandoId} />
          )}

          {data.total > 0 && (
            <Paginacion
              page={data.page}
              limit={data.limit}
              total={data.total}
              onCambiarPagina={(nueva) => cambiarFiltros({ page: nueva })}
            />
          )}
        </div>
      )}
    </>
  );
}
