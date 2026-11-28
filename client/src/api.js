// Módulo central de peticiones a la API. Todas las llamadas pasan por peticion():
//  - añade el token JWT (Authorization: Bearer ...) si hay sesión,
//  - comprueba response.ok (fetch no trata un 404 o un 500 como error),
//  - convierte los errores en un ErrorApi con el estado y las incidencias por campo,
//  - ante un 401 de una petición autenticada, avisa para cerrar la sesión.

const BASE = import.meta.env.VITE_API_URL ?? "/api";
export const CLAVE_TOKEN = "racing.token";

let alNoAutorizado = () => {};

// El AuthContext registra aquí qué hacer ante un 401 (cerrar sesión)
export function registrarAlNoAutorizado(funcion) {
  alNoAutorizado = funcion;
}

export function obtenerToken() {
  try {
    return localStorage.getItem(CLAVE_TOKEN);
  } catch {
    return null;
  }
}

export class ErrorApi extends Error {
  constructor(estado, mensaje, incidencias = []) {
    super(mensaje);
    this.name = "ErrorApi";
    this.estado = estado; // 0 = sin conexión
    this.incidencias = incidencias; // [{ field, message }]
  }
}

function mensajePorEstado(estado) {
  if (estado === 400) return "Los datos enviados no son válidos.";
  if (estado === 401) return "Tu sesión no es válida. Inicia sesión de nuevo.";
  if (estado === 403) return "No tienes permiso para hacer esto.";
  if (estado === 404) return "No se ha encontrado lo que buscas.";
  return "Ha ocurrido un error en el servidor. Inténtalo de nuevo.";
}

export async function peticion(ruta, { method = "GET", body, autenticada = true, signal } = {}) {
  const cabeceras = {};
  const token = autenticada ? obtenerToken() : null;
  if (token) cabeceras.Authorization = `Bearer ${token}`;
  if (body !== undefined) cabeceras["Content-Type"] = "application/json";

  let respuesta;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      method,
      headers: cabeceras,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err; // petición cancelada a propósito
    throw new ErrorApi(0, "No se pudo conectar con el servidor. Comprueba que la API está arrancada.");
  }

  if (respuesta.status === 204) return null;

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }

  if (!respuesta.ok) {
    // La API siempre responde errores en JSON. Un 5xx sin JSON viene de un proxy o
    // pasarela (por ejemplo, el servidor de desarrollo de Vite con la API apagada).
    if (datos === null && respuesta.status >= 500) {
      throw new ErrorApi(0, "No se pudo conectar con el servidor. Comprueba que la API está arrancada.");
    }
    // 401 de una petición que llevaba token: la sesión ya no vale
    if (respuesta.status === 401 && token) alNoAutorizado();
    throw new ErrorApi(respuesta.status, datos?.error ?? mensajePorEstado(respuesta.status), datos?.errors ?? []);
  }
  return datos;
}
