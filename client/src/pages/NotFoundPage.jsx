import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="tarjeta tarjeta--estrecha">
      <h1>Página no encontrada</h1>
      <p>La dirección que buscas no existe o se ha movido.</p>
      <p>
        <Link to="/" className="boton">
          Ir a la plantilla
        </Link>
      </p>
    </section>
  );
}
