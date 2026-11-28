// Envoltorio de un campo de formulario: etiqueta, control y el error del servidor
// (incidencia de Zod) justo debajo del campo al que corresponde.
export default function Campo({ id, etiqueta, error, ayuda, children }) {
  return (
    <div className={`campo${error ? " campo--error" : ""}`}>
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda && !error && (
        <p className="campo__ayuda" id={`${id}-ayuda`}>
          {ayuda}
        </p>
      )}
      {error && (
        <p className="campo__error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
