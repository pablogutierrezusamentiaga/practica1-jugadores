import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function cerrarSesion() {
    logout();
    navigate("/");
  }

  return (
    <>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="cabecera">
        <Link to="/" className="marca">
          <span className="marca__escudo" aria-hidden="true">
            RC
          </span>
          <span>Plantilla del Racing</span>
        </Link>
        <nav aria-label="Principal" className="nav">
          <NavLink to="/" end>
            Jugadores
          </NavLink>
          {user && <NavLink to="/jugadores/nuevo">Nuevo jugador</NavLink>}
        </nav>
        <div className="sesion">
          {user ? (
            <>
              <span className="sesion__usuario">
                {user.email}
                {user.role === "admin" && <span className="etiqueta">admin</span>}
              </span>
              <button type="button" className="boton boton--secundario" onClick={cerrarSesion}>
                Cerrar sesión
              </button>
            </>
          ) : (
            <Link to="/login" className="boton">
              Iniciar sesión
            </Link>
          )}
        </div>
      </header>
      <main id="contenido" className="contenido">
        <Outlet />
      </main>
      <footer className="pie">Práctica 2 · Full-Stack Application · CUNEF Universidad</footer>
    </>
  );
}
