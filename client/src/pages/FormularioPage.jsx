import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { ErrorApi, peticion } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { puedeModificar } from "../utils/permisos.js";
import Campo from "../components/Campo.jsx";
import { Aviso, Cargando, ErrorMensaje } from "../components/Estado.jsx";

const VALORES_INICIALES = { nombre: "", posicion: "", goles: "0", titular: false };

// Crear (/jugadores/nuevo) y editar (/jugadores/:id/editar). El formulario no
// valida por su cuenta: envía los datos y pinta junto a cada campo las
// incidencias que devuelve el servidor (400 con { errors: [{ field, message }] }).
export default function FormularioPage() {
  const { id } = useParams();
  const editando = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [valores, setValores] = useState(VALORES_INICIALES);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [enviando, setEnviando] = useState(false);

  // En edición se carga el jugador actual (mismo hook que el listado y el detalle)
  const { data: jugador, loading, error, recargar } = useApi(`/jugadores/${id}`, { activo: editando });

  useEffect(() => {
    if (jugador) {
      setValores({
        nombre: jugador.nombre,
        posicion: jugador.posicion,
        goles: String(jugador.goles),
        titular: jugador.titular,
      });
    }
  }, [jugador]);

  function cambiar(campo, valor) {
    setValores((anteriores) => ({ ...anteriores, [campo]: valor }));
    setErrores((anteriores) => ({ ...anteriores, [campo]: undefined }));
  }

  async function enviar(evento) {
    evento.preventDefault();
    setErrores({});
    setErrorGeneral(null);
    setEnviando(true);

    // PUT sustituye el jugador entero, por eso se envían siempre los cuatro campos.
    // Los campos vacíos se envían como ausentes para que el servidor diga "es obligatorio".
    const cuerpo = {
      nombre: valores.nombre === "" ? undefined : valores.nombre,
      posicion: valores.posicion === "" ? undefined : valores.posicion,
      titular: valores.titular,
    };
    if (valores.goles !== "") cuerpo.goles = Number(valores.goles);

    try {
      const guardado = await peticion(editando ? `/jugadores/${id}` : "/jugadores", {
        method: editando ? "PUT" : "POST",
        body: cuerpo,
      });
      navigate(`/jugadores/${guardado.id}`, {
        state: { mensaje: editando ? "Jugador actualizado correctamente." : "Jugador creado correctamente." },
      });
    } catch (err) {
      if (err instanceof ErrorApi && err.estado === 400 && err.incidencias.length > 0) {
        const porCampo = {};
        for (const { field, message } of err.incidencias) {
          porCampo[field] = porCampo[field] ? `${porCampo[field]} ${message}` : message;
        }
        setErrores(porCampo);
        setErrorGeneral("Revisa los campos marcados.");
      } else {
        setErrorGeneral(err instanceof ErrorApi ? err.message : "No se pudo guardar el jugador.");
      }
      setEnviando(false);
    }
  }

  const volver = editando ? `/jugadores/${id}` : "/";

  if (editando && loading) return <Cargando texto="Cargando jugador…" />;
  if (editando && error) {
    return (
      <>
        <ErrorMensaje error={error} onReintentar={error.estado === 404 ? undefined : recargar} />
        <p>
          <Link to="/">← Volver a la plantilla</Link>
        </p>
      </>
    );
  }
  if (editando && jugador && !puedeModificar(user, jugador)) {
    return (
      <>
        <Aviso tipo="error">No tienes permiso para editar este jugador: solo puede hacerlo su propietario o un administrador.</Aviso>
        <p>
          <Link to={volver}>← Volver</Link>
        </p>
      </>
    );
  }

  // Enlaza el control con su mensaje: el error si lo hay y, si no, el texto de ayuda
  const propiedadesCampo = (campo, conAyuda = false) => ({
    "aria-invalid": errores[campo] ? "true" : undefined,
    "aria-describedby": errores[campo] ? `${campo}-error` : conAyuda ? `${campo}-ayuda` : undefined,
  });

  return (
    <>
      <p>
        <Link to={volver}>← Volver</Link>
      </p>
      <h1>{editando ? "Editar jugador" : "Nuevo jugador"}</h1>

      {errorGeneral && <Aviso tipo="error">{errorGeneral}</Aviso>}

      <form className="formulario" onSubmit={enviar} noValidate>
        <Campo id="nombre" etiqueta="Nombre" error={errores.nombre} ayuda="Entre 1 y 60 caracteres.">
          <input
            id="nombre"
            type="text"
            value={valores.nombre}
            onChange={(e) => cambiar("nombre", e.target.value)}
            autoComplete="off"
            {...propiedadesCampo("nombre", true)}
          />
        </Campo>

        <Campo id="posicion" etiqueta="Posición" error={errores.posicion}>
          <select
            id="posicion"
            value={valores.posicion}
            onChange={(e) => cambiar("posicion", e.target.value)}
            {...propiedadesCampo("posicion")}
          >
            <option value="">Selecciona una posición</option>
            <option value="portero">Portero</option>
            <option value="defensa">Defensa</option>
            <option value="centrocampista">Centrocampista</option>
            <option value="delantero">Delantero</option>
          </select>
        </Campo>

        <Campo id="goles" etiqueta="Goles" error={errores.goles} ayuda="Un número entero entre 0 y 100.">
          <input
            id="goles"
            type="number"
            inputMode="numeric"
            value={valores.goles}
            onChange={(e) => cambiar("goles", e.target.value)}
            {...propiedadesCampo("goles", true)}
          />
        </Campo>

        <div className={`campo${errores.titular ? " campo--error" : ""}`}>
          <label className="casilla" htmlFor="titular">
            <input
              id="titular"
              type="checkbox"
              checked={valores.titular}
              onChange={(e) => cambiar("titular", e.target.checked)}
              {...propiedadesCampo("titular")}
            />
            Es titular
          </label>
          {errores.titular && (
            <p className="campo__error" id="titular-error">
              {errores.titular}
            </p>
          )}
        </div>

        <div className="formulario__acciones">
          <button type="submit" className="boton" disabled={enviando}>
            {enviando ? "Guardando…" : editando ? "Guardar cambios" : "Crear jugador"}
          </button>
          <Link to={volver} className="boton boton--secundario">
            Cancelar
          </Link>
        </div>
      </form>
    </>
  );
}
