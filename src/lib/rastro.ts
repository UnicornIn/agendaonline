import { buscarServicio } from "../data/catalog";
import type { Reserva } from "../types";

/* =========================================================
   Lo que la clienta tenía escogido, para el rastro del backend

   El backend ya anota los `servicio_id` que viajan. Eso es lo que la web
   RESOLVIÓ; esto es lo que ESCOGIÓ. Cuando los dos coinciden no aporta nada,
   y por eso casi siempre sobra. Cuando NO coinciden es lo único que queda.

   El 2026-12-28 se agendó en Suramericana una nivelación de color sola —un
   recargo que no se vende suelto— porque el principal se había quedado sin
   resolver. Preguntar "¿y entonces a qué venía?" no tuvo respuesta: el rastro
   guarda los pasos con intención y a propósito NO las lecturas, así que el
   catálogo y las horas que miró no quedaron en ningún lado.

   Ahora eso no debería volver a pasar —ver `RequireDiagnostico`—, pero esto
   es para la próxima que no vimos venir.
   ========================================================= */

export interface SeleccionParaRastro {
  /** El id corto de `PRESENTACION`, p. ej. "c-canas". */
  servicio?: string;
  /** Cómo se llama en la pantalla. Va aparte porque el rastro lo lee una
   *  persona, y "c-canas" obliga a ir a buscar qué era. */
  nombre?: string;
  densidad?: string;
  plasticidad?: string;
  /** Como se llaman en la pantalla, no en la agenda. */
  extras?: string[];
}

/**
 * Lo escogido, o `undefined` si no hay nada que contar.
 *
 * `undefined` y no `{}`: el campo es opcional en el backend y un objeto vacío
 * solo haría ruido en el renglón.
 */
export function seleccionDeLaReserva(reserva: Reserva): SeleccionParaRastro | undefined {
  const s = buscarServicio(reserva.svc);
  const salida: SeleccionParaRastro = {};

  if (reserva.svc) salida.servicio = reserva.svc;
  if (s?.nombre) salida.nombre = s.nombre;
  if (reserva.dens) salida.densidad = reserva.dens;
  if (reserva.plast) salida.plasticidad = reserva.plast;
  if (reserva.extras.length) salida.extras = [...reserva.extras];

  return Object.keys(salida).length ? salida : undefined;
}
