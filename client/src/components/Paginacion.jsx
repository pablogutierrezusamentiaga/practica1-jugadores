// Controles de paginación. Usan page, limit y total tal como los devuelve la API
// (el total es el del conjunto ya filtrado, antes de paginar).
export default function Paginacion({ page, limit, total, onCambiarPagina }) {
  const totalPaginas = Math.max(1, Math.ceil(total / limit));
  const desde = total === 0 ? 0 : (page - 1) * limit + 1;
  const hasta = Math.min(page * limit, total);

  return (
    <nav className="paginacion" aria-label="Paginación">
      <p className="paginacion__resumen">
        Mostrando {desde}–{hasta} de {total}
      </p>
      <div className="paginacion__botones">
        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => onCambiarPagina(page - 1)}
          disabled={page <= 1}
        >
          Anterior
        </button>
        <span aria-current="page">
          Página {page} de {totalPaginas}
        </span>
        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => onCambiarPagina(page + 1)}
          disabled={page >= totalPaginas}
        >
          Siguiente
        </button>
      </div>
    </nav>
  );
}
