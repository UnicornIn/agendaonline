import type { Adicional, Densidad, Modo, Servicio } from "../types";
import { maquinaDeEstaSede } from "./sede";
import {
  ADICIONAL_CORTE,
  ETIQUETA_GRUPO as ETIQUETA,
  NOTA_GRUPO as NOTA,
  ORDEN_GRUPOS as ORDEN,
  SOLO_PARA_QUIEN_YA_VINO,
} from "./presentacion";

/* =========================================================
   El catálogo de la sesión

   Ya no es una lista escrita a mano: la manda la agenda en `/catalogo` y se
   guarda acá una vez, al arrancar. Todo lo que la web calcula —el valor
   exacto, el bloque que se reserva, qué adicionales caben— sigue saliendo de
   estas formas, así que las pantallas no cambiaron: cambió de dónde vienen.

   Es un módulo con estado, a propósito. La alternativa era pasar el catálogo
   por props o por contexto hasta `pricing.ts`, que son funciones puras que no
   deberían saber de React. Una sesión tiene un catálogo y se carga una vez;
   el router no deja entrar al flujo hasta que esté.
   ========================================================= */

let CATALOGO: Servicio[] = [];

/** Lo llama el arranque con lo que respondió `/catalogo`. */
export function cargarCatalogo(servicios: Servicio[]): void {
  CATALOGO = servicios;
}

/** Para pantallas que necesitan recorrerlo entero. */
export const catalogoActual = (): Servicio[] => CATALOGO;

/** Los grupos que de verdad tienen servicios, en el orden del menú. Un grupo
 *  vacío —porque la sede no presta nada de esa familia— no se pinta. */
export const gruposConServicios = (): string[] =>
  ORDEN.filter((g) => CATALOGO.some((s) => s.grupo === g));

export const ORDEN_GRUPOS = ORDEN;
export const ETIQUETA_GRUPO = ETIQUETA;
export const NOTA_GRUPO = NOTA;

/** La pista de cada densidad, para que la clienta se reconozca sin saber el término */
export const PISTA_DENSIDAD: Record<Densidad, [es: string, en: string]> = {
  "Baja": ["Se ve el cuero cabelludo con facilidad", "You can easily see the scalp"],
  "Media": ["Se ve solo si abres el cabello", "Only visible if you part it"],
  "Alta": ["Casi no se ve el cuero cabelludo", "The scalp is barely visible"],
  "Extra alta": ["Volumen muy abundante, la mano no lo abarca", "Very full, your hand can't hold it all"],
};

/**
 * Indicativo, bandera y cuántos dígitos esperamos.
 *
 * El largo no es decorativo: es lo que valida el formulario, y es por país
 * porque un celular español de 9 dígitos no está incompleto.
 */
export const PAISES: Array<[codigo: string, bandera: string, digitos: number]> = [
  ["+57", "🇨🇴", 10], ["+1", "🇺🇸", 10], ["+34", "🇪🇸", 9], ["+39", "🇮🇹", 10],
  ["+52", "🇲🇽", 10], ["+58", "🇻🇪", 10], ["+51", "🇵🇪", 9], ["+56", "🇨🇱", 9],
  ["+593", "🇪🇨", 9], ["+507", "🇵🇦", 8],
];

// Los datos de pago vivían acá, quemados: la cuenta y la llave de
// Suramericana. Se fueron a `GET /config` el 2026-11-19, con el multi-sede,
// porque son de CADA sede y escribirlos acá era mostrarle a la clienta de
// Cali dónde consignarle a Medellín. Ver `pagos()` en `configAgenda.ts`.

/* ---------- Búsquedas sobre el catálogo ---------- */

export const buscarServicio = (id: string | null): Servicio | undefined =>
  CATALOGO.find((s) => s.id === id);

export const serviciosDelGrupo = (grupo: string): Servicio[] =>
  CATALOGO.filter((s) => s.grupo === grupo).sort((a, b) => a.orden - b.orden);

/**
 * Si este servicio se le propone a quien está agendando ahora.
 *
 * Hoy solo depende de si es clienta o entró por "cita primera vez": hay
 * servicios que sin un punto de comparación se escogen mal. Ver
 * `SOLO_PARA_QUIEN_YA_VINO`.
 *
 * `modo` en `null` —todavía no eligió por dónde entrar— se trata como
 * clienta: es el menú completo, que es lo que había antes de esta regla, y
 * la dirección segura cuando no se sabe. Quien entre por primera vez va a
 * pasar por `StartPage`, que lo deja en `"nueva"` antes de llegar al menú.
 *
 * Esto filtra lo que se OFRECE, no lo que existe: el servicio sigue en el
 * catálogo, se puede agendar en el salón y lo ve cualquiera que ya haya
 * venido. No es una regla de precio ni de permiso.
 */
export const seOfreceEnModo = (s: Servicio, modo: Modo | null): boolean =>
  modo !== "nueva" || !SOLO_PARA_QUIEN_YA_VINO.has(s.familia ?? "");

/** Las densidades que ese servicio ofrece. Solo las de su matriz: ofrecer una
 *  que no tiene fila daría un precio que no existe. */
export const densidadesDe = (s: Servicio): Densidad[] => (s.matriz ?? []).map((r) => r.d);

/**
 * Si esa plasticidad se presta para ese servicio.
 *
 * "Definición sencilla" tiene toda la columna `pb` en N/A porque no aplica a
 * plasticidades bajas. La pantalla desactiva esa opción en vez de dejar
 * elegirla y mostrar un precio vacío.
 */
export const plasticidadDisponible = (s: Servicio, p: "pa" | "pb"): boolean =>
  (s.matriz ?? []).some((r) => {
    const v = p === "pa" ? r.pa : r.pb;
    return Boolean(v) && String(v).toUpperCase() !== "N/A";
  });

export const adicionalesDe = (s: Servicio | undefined): Adicional[] => s?.adicionales ?? [];

/**
 * Si en esta reserva hay corte y por lo tanto hay que preguntar con qué se hace.
 *
 * Mira las dos formas en que un corte entra a la cita: dentro del servicio
 * —el Full, los de hombre, los de niño: lo dice `requiereCorte`— o agregado
 * suelto desde adicionales. Por eso recibe los extras y no solo el servicio.
 *
 * En una sede sin nadie marcado devuelve false siempre: sin saber quién usa
 * máquina no hay a quién filtrar, y la pregunta sería un paso más que no
 * decide nada. Quién está marcada sale de `GET /config`, o sea de la ficha en
 * la agenda; ver `maquinaDeEstaSede`.
 */
export const llevaCorte = (s: Servicio | undefined, extras: string[]): boolean =>
  maquinaDeEstaSede().length > 0 &&
  (!!s?.requiereCorte || extras.includes(ADICIONAL_CORTE));

/* ---------- Del id de la agenda a lo que la web entiende ---------- */

/**
 * Qué es, en términos de la web, un `servicio_id` que mandó la agenda.
 *
 * Hace falta para el historial: la agenda guarda las citas con sus ids, y para
 * ofrecer "repetir" hay que saber que `SV-21649` es el Full con densidad alta
 * y plasticidad P.A — servicio, diagnóstico y todo.
 */
export interface Ubicacion {
  servicio: Servicio;
  dens: Densidad | null;
  plast: "pa" | "pb" | null;
}

/**
 * El id de HTML donde empieza un grupo del menú.
 *
 * Lo escribe MenuPage y lo apunta la tarjeta de "escoge cuál" del historial,
 * para que al tocarla el menú abra ya en Uñas y no arriba del todo.
 */
export const anclaGrupo = (grupo: string): string =>
  "g-" + grupo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function ubicarServicioId(id: string): Ubicacion | null {
  for (const s of CATALOGO) {
    if (s.servicioId === id) return { servicio: s, dens: null, plast: null };
    for (const fila of s.matriz ?? []) {
      if (fila.idA === id) return { servicio: s, dens: fila.d, plast: "pa" };
      if (fila.idB === id) return { servicio: s, dens: fila.d, plast: "pb" };
    }
  }
  return null;
}

/** El nombre del adicional con ese id, o null si ese id no es un adicional. */
export function ubicarAdicional(id: string): string | null {
  for (const s of CATALOGO) {
    const a = (s.adicionales ?? []).find((x) => x.servicioId === id);
    if (a) return a.n;
  }
  return null;
}
