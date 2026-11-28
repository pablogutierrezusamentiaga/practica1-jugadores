import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { ErrorApi } from "../api.js";
import Campo from "../components/Campo.jsx";
import { Aviso } from "../components/Estado.jsx";

export default function LoginPage() {
  const { user, login, avisoSesion, limpiarAvisoSesion } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const destino = location.state?.from ?? "/";

  // Si ya hay sesión, no tiene sentido mostrar el formulario
  if (user) return <Navigate to={destino} replace />;

  async function enviar(evento) {
    evento.preventDefault();
    setError(null);
    limpiarAvisoSesion();
    setEnviando(true);
    try {
      await login(email.trim(), password);
      navigate(destino, { replace: true });
    } catch (err) {
      if (err instanceof ErrorApi && err.estado === 401) {
        setError("Correo o contraseña incorrectos.");
      } else {
        setError(err instanceof ErrorApi ? err.message : "No se pudo iniciar sesión.");
      }
      setEnviando(false);
    }
  }

  return (
    <section className="tarjeta tarjeta--estrecha">
      <h1>Iniciar sesión</h1>

      {avisoSesion && <Aviso tipo="error">{avisoSesion}</Aviso>}
      {location.state?.from && !avisoSesion && <Aviso tipo="error">Inicia sesión para continuar.</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}

      <form className="formulario" onSubmit={enviar}>
        <Campo id="email" etiqueta="Correo electrónico">
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />
        </Campo>
        <Campo id="password" etiqueta="Contraseña">
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Campo>
        <div className="formulario__acciones">
          <button type="submit" className="boton" disabled={enviando}>
            {enviando ? "Entrando…" : "Entrar"}
          </button>
        </div>
      </form>

      <p className="nota">
        Cuentas de demostración: <code>usuario@racing.test</code> / <code>Racing2026!</code> (usuario) y{" "}
        <code>admin@racing.test</code> / <code>Admin2026!</code> (administrador).
      </p>
    </section>
  );
}
