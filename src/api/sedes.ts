import { ApiError, http } from "./httpClient";
import { ENDPOINTS } from "../config/endpoints";
import type { ConfigAgenda, SedePublica } from "../types";

/* =========================================================
   Qué sedes agendan por internet

   Es la única llamada del módulo que NO cuelga de una sede, por razones
   obvias: es la lista de sedes. Se pide una vez al arrancar y decide dos
   cosas a la vez — si el apodo de la URL existe, y qué se le ofrece a quien
   llegue a la raíz del sitio sin apodo.

   El backend no devuelve el `sede_id` de nadie. Lo que viaja es el apodo, que
   es lo que ya está en la URL.
   ========================================================= */

export function listarSedes(): Promise<SedePublica[]> {
  return http
    .get<{ sedes: SedePublica[] }>(ENDPOINTS.sedes)
    .then((r) => r.sedes ?? []);
}

/**
 * La sede detrás de un apodo que NO está en `GET /sedes`, o `null`.
 *
 * Una agenda privada es un segundo apodo contra una sede que ya está abierta,
 * y a propósito no sale en esa lista: existe para un enlace concreto, no para
 * la portada. Así que la única forma de saber si un apodo es una de esas es
 * preguntarle al servidor por su config.
 *
 * Se pregunta en vez de llevar la lista escrita acá por lo mismo que la lista
 * blanca no está escrita acá: sería duplicar configuración del servidor en un
 * sitio que se despliega aparte, y abrir la siguiente agenda privada pediría
 * recompilar la web.
 *
 * `null` es la respuesta normal, no un fallo: significa que ese segmento no
 * era un apodo —casi siempre porque es un paso del flujo— o que la agenda
 * está apagada. Un error de red sí se deja pasar, porque ahí no se sabe.
 */
export function buscarAgendaPrivada(apodo: string): Promise<SedePublica | null> {
  return http
    .get<ConfigAgenda>(`/${encodeURIComponent(apodo)}/config`)
    .then((c) => c.sede ?? null)
    .catch((err: unknown) => {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) return null;
      throw err;
    });
}
