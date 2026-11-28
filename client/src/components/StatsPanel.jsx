import { useApi } from "../hooks/useApi.js";
import { Cargando, ErrorMensaje } from "./Estado.jsx";

const ETIQUETAS = {
  portero: "Porteros",
  defensa: "Defensas",
  centrocampista: "Centrocampistas",
  delantero: "Delanteros",
};

// Resumen de GET /jugadores/stats, calculado en PostgreSQL
export default function StatsPanel() {
  const { data, loading, error, recargar } = useApi("/jugadores/stats");

  return (
    <section className="stats" aria-labelledby="titulo-stats">
      <h2 id="titulo-stats" className="stats__titulo">
        Resumen de la plantilla
      </h2>
      {loading && <Cargando texto="Cargando estadísticas…" />}
      {error && <ErrorMensaje error={error} onReintentar={recargar} />}
      {data && (
        <dl className="stats__lista">
          <div>
            <dt>Jugadores</dt>
            <dd>{data.total}</dd>
          </div>
          <div>
            <dt>Titulares</dt>
            <dd>{data.titulares}</dd>
          </div>
          <div>
            <dt>Media de goles</dt>
            <dd>{data.mediaGoles}</dd>
          </div>
          {Object.entries(data.porPosicion).map(([posicion, total]) => (
            <div key={posicion}>
              <dt>{ETIQUETAS[posicion] ?? posicion}</dt>
              <dd>{total}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
