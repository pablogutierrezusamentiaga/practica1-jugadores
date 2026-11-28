import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { CLAVE_TOKEN, obtenerToken, peticion, registrarAlNoAutorizado } from "../api.js";

const AuthContext = createContext(null);

// El JWT lleva { sub, email, role, exp }. Se decodifica el payload (no se
// verifica la firma: eso lo hace siempre el servidor) para conocer al usuario
// y descartar tokens ya caducados.
function usuarioDelToken(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join("")
    );
    const payload = JSON.parse(json);
    if (!payload.exp || payload.exp * 1000 <= Date.now()) return null;
    return { id: Number(payload.sub), email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

function guardarToken(token) {
  try {
    if (token) localStorage.setItem(CLAVE_TOKEN, token);
    else localStorage.removeItem(CLAVE_TOKEN);
  } catch {
    // sin localStorage la sesión dura solo mientras no se recargue la página
  }
}

// Recupera la sesión al recargar la página
function sesionGuardada() {
  const token = obtenerToken();
  if (!token) return null;
  const user = usuarioDelToken(token);
  if (!user) {
    guardarToken(null);
    return null;
  }
  return { token, user };
}

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(sesionGuardada);
  const [avisoSesion, setAvisoSesion] = useState(null);

  const logout = useCallback(() => {
    guardarToken(null);
    setSesion(null);
  }, []);

  // POST /auth/login. Si las credenciales no valen, lanza un ErrorApi (401).
  const login = useCallback(async (email, password) => {
    const datos = await peticion("/auth/login", {
      method: "POST",
      body: { email, password },
      autenticada: false, // un 401 aquí es "credenciales incorrectas", no sesión caducada
    });
    const user = usuarioDelToken(datos.token) ?? datos.user;
    guardarToken(datos.token);
    setAvisoSesion(null);
    setSesion({ token: datos.token, user });
    return user;
  }, []);

  // Ante un 401 de una petición autenticada: cerrar sesión y avisar
  useEffect(() => {
    registrarAlNoAutorizado(() => {
      logout();
      setAvisoSesion("Tu sesión ha caducado. Inicia sesión de nuevo.");
    });
  }, [logout]);

  const valor = useMemo(
    () => ({
      user: sesion?.user ?? null,
      login,
      logout,
      avisoSesion,
      limpiarAvisoSesion: () => setAvisoSesion(null),
    }),
    [sesion, login, logout, avisoSesion]
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return contexto;
}
