// Componentes para los estados de la interfaz: carga, error, vacío y aviso (éxito).

export function Cargando({ texto = "Cargando…" }) {
  return (
    <p className="estado estado--carga" role="status">
      <span className="spinner" aria-hidden="true" />
      {texto}
    </p>
  );
}

export function ErrorMensaje({ error, onReintentar }) {
  return (
    <div className="estado estado--error" role="alert">
      <p>{error?.message ?? "Ha ocurrido un error."}</p>
      {error?.incidencias?.length > 0 && (
        <ul>
          {error.incidencias.map((i, indice) => (
            <li key={`${i.field}-${indice}`}>
              <strong>{i.field}:</strong> {i.message}
            </li>
          ))}
        </ul>
      )}
      {onReintentar && (
        <button type="button" className="boton boton--secundario" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Vacio({ titulo, children }) {
  return (
    <div className="estado estado--vacio">
      <p className="estado__titulo">{titulo}</p>
      {children}
    </div>
  );
}

// tipo: "exito" | "error". Los avisos de éxito se anuncian con role="status".
export function Aviso({ tipo = "exito", children, onCerrar }) {
  return (
    <div className={`aviso aviso--${tipo}`} role={tipo === "error" ? "alert" : "status"}>
      <span>{children}</span>
      {onCerrar && (
        <button type="button" className="aviso__cerrar" onClick={onCerrar} aria-label="Cerrar aviso">
          ×
        </button>
      )}
    </div>
  );
}
