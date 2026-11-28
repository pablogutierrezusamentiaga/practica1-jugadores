import { useEffect, useState } from "react";

const POSICIONES = [
  ["portero", "Portero"],
  ["defensa", "Defensa"],
  ["centrocampista", "Centrocampista"],
  ["delantero", "Delantero"],
];

const ORDENES = [
  ["", "Sin ordenar"],
  ["nombre:asc", "Nombre (A-Z)"],
  ["nombre:desc", "Nombre (Z-A)"],
  ["goles:desc", "Goles (de más a menos)"],
  ["goles:asc", "Goles (de menos a más)"],
];

// Formulario de búsqueda y filtros. No filtra nada por su cuenta: avisa de los
// cambios (onCambiar) y la lista vuelve a pedir los datos a la API.
export default function FiltrosJugadores({ filtros, onCambiar, onLimpiar, hayFiltros, puedeFiltrarPropios }) {
  // El texto de búsqueda espera 300 ms tras la última tecla para no lanzar una petición por letra
  const [busqueda, setBusqueda] = useState(filtros.search);

  useEffect(() => {
    setBusqueda(filtros.search);
  }, [filtros.search]);

  useEffect(() => {
    if (busqueda === filtros.search) return undefined;
    const temporizador = setTimeout(() => onCambiar({ search: busqueda }), 300);
    return () => clearTimeout(temporizador);
  }, [busqueda, filtros.search, onCambiar]);

  return (
    <form className="filtros" role="search" aria-label="Buscar y filtrar jugadores" onSubmit={(e) => e.preventDefault()}>
      <div className="filtros__campo filtros__campo--ancho">
        <label htmlFor="f-search">Buscar por nombre</label>
        <input
          id="f-search"
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Ej.: Iker"
        />
      </div>

      <div className="filtros__campo">
        <label htmlFor="f-posicion">Posición</label>
        <select id="f-posicion" value={filtros.posicion} onChange={(e) => onCambiar({ posicion: e.target.value })}>
          <option value="">Todas</option>
          {POSICIONES.map(([valor, texto]) => (
            <option key={valor} value={valor}>
              {texto}
            </option>
          ))}
        </select>
      </div>

      <div className="filtros__campo">
        <label htmlFor="f-titular">Titularidad</label>
        <select id="f-titular" value={filtros.titular} onChange={(e) => onCambiar({ titular: e.target.value })}>
          <option value="">Todos</option>
          <option value="true">Titulares</option>
          <option value="false">No titulares</option>
        </select>
      </div>

      <div className="filtros__campo">
        <label htmlFor="f-orden">Ordenar por</label>
        <select id="f-orden" value={filtros.orden} onChange={(e) => onCambiar({ orden: e.target.value })}>
          {ORDENES.map(([valor, texto]) => (
            <option key={valor} value={valor}>
              {texto}
            </option>
          ))}
        </select>
      </div>

      <div className="filtros__campo">
        <label htmlFor="f-limit">Por página</label>
        <select id="f-limit" value={filtros.limit} onChange={(e) => onCambiar({ limit: e.target.value })}>
          {["5", "10", "20", "50"].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>

      <div className="filtros__acciones">
        {puedeFiltrarPropios && (
          <label className="casilla">
            <input
              type="checkbox"
              checked={filtros.soloMios}
              onChange={(e) => onCambiar({ soloMios: e.target.checked })}
            />
            Solo mis jugadores
          </label>
        )}
        {hayFiltros && (
          <button type="button" className="boton boton--secundario" onClick={onLimpiar}>
            Limpiar filtros
          </button>
        )}
      </div>
    </form>
  );
}
