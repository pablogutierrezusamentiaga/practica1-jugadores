import { useCallback, useEffect, useState } from "react";
import { peticion } from "../api.js";

// Hook reutilizable para leer datos de la API. Devuelve { data, loading, error, recargar }.
//  - Vuelve a pedir los datos cada vez que cambia la ruta (por ejemplo, el id de
//    un jugador o los filtros de la lista).
//  - Cancela la petición anterior al cambiar de ruta o al desmontar, para que
//    una respuesta antigua nunca pise a una más reciente.
//  - activo = false evita la petición (por ejemplo, en el formulario de "nuevo").
export function useApi(ruta, { activo = true } = {}) {
  const [estado, setEstado] = useState({ data: null, loading: activo, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!activo) {
      setEstado({ data: null, loading: false, error: null });
      return undefined;
    }

    const controlador = new AbortController();
    setEstado((anterior) => ({ ...anterior, loading: true, error: null }));

    peticion(ruta, { signal: controlador.signal })
      .then((data) => setEstado({ data, loading: false, error: null }))
      .catch((error) => {
        if (error.name === "AbortError") return;
        setEstado({ data: null, loading: false, error });
      });

    return () => controlador.abort();
  }, [ruta, activo, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  return { ...estado, recargar };
}
