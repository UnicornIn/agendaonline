import { business } from "../config/business";
import type { Campana, ConfigAgenda, PagosSede } from "../types";

/* =========================================================
   Lo que la agenda sabe del negocio, traído una vez

   `GET /config` ya existía y la web no lo estaba usando: el abono vivía
   quemado en `catalog.ts` como `ABONO = 50_000`. Eso era una verdad duplicada
   y además equivocada — el backend cobra un abono distinto para colorimetría
   ($90.000, porque separa insumos) y la pantalla seguía diciendo $50.000.
   Mientras el color estuvo fuera del catálogo nadie lo notaba: ninguna
   categoría con abono propio llegaba a esa pantalla.

   Se carga en la misma puerta que el catálogo, y es igual de obligatoria: sin
   ella no se sabe cuánto hay que transferir.
   ========================================================= */

let CONFIG: ConfigAgenda | null = null;

export function cargarConfigAgenda(config: ConfigAgenda): void {
  CONFIG = config;
}

/**
 * La config de la agenda.
 *
 * Lanza si todavía no llegó. Es a propósito: todo lo que la usa vive detrás de
 * la puerta que la carga, así que llegar acá sin config es un error de
 * programación, no un estado que haya que pintar. Devolver un abono inventado
 * sería peor: se ve igual de bien que el real.
 */
export function configAgenda(): ConfigAgenda {
  if (!CONFIG) throw new Error("Se usó la configuración de la agenda antes de cargarla");
  return CONFIG;
}

/**
 * Lo que se abona para apartar el cupo, según las categorías del bloque.
 *
 * El MAYOR de los que apliquen, no la suma ni el del principal, exactamente
 * como lo calcula `_abono_de` en el backend: si el bloque incluye colorimetría
 * el abono es el de colorimetría, porque el motivo del abono es el insumo. Las
 * dos cuentas tienen que dar lo mismo — es la cifra que ella transfiere.
 */
export function abono(categorias: ReadonlyArray<string | null | undefined> = []): number {
  const { porDefecto, porCategoria } = configAgenda().abono;
  const aplican = categorias
    .map((c) => (c ? porCategoria[c] : undefined))
    .filter((v): v is number => typeof v === "number");
  return aplican.length ? Math.max(...aplican) : porDefecto;
}

/** Una campaña que no existe: ninguna fecha entra y nadie ve nada. */
const SIN_CAMPANA: Campana = {
  campana: "", tipo: "", porcentaje: 0, desde: "", hasta: "", familias: [],
  titulo: "", detalle: "", aviso: "",
};

/** Lo que `tipo` dice cuando el beneficio es un regalo y no una rebaja. */
const OBSEQUIO = "obsequio";

/**
 * La campaña vigente: porcentaje, fechas y los textos.
 *
 * Cae a `SIN_CAMPANA` si el backend no manda el bloque. Eso pasa de verdad y
 * por unos minutos: la web y la agenda se despliegan por separado, así que
 * entre una y otra hay una ventana en la que este campo no existe todavía.
 * Sin el respaldo, `campana().porcentaje` lanza y la pantalla entera se cae
 * —no el descuento: la pantalla— por una promoción que ni siquiera había
 * empezado. Con él, en esa ventana sencillamente no hay campaña, que es lo
 * que pasaba ayer.
 *
 * `hasta` vacío hace que `cubreLaFecha` sea falso siempre: ninguna fecha
 * `YYYY-MM-DD` es menor o igual que la cadena vacía.
 */
export const campana = (): Campana => configAgenda().promocion ?? SIN_CAMPANA;

/**
 * Si el beneficio de esta campaña es un regalo y no una rebaja.
 *
 * Lo decide el backend y la web no lo deduce: un obsequio y un descuento se
 * ven igual en la pantalla del banner y distinto en la del precio, y de las
 * dos pantallas la que importa es la del precio. Tacharle a la clienta el
 * precio por un regalo es prometerle una plata que la caja le va a cobrar.
 *
 * Ausente se lee como descuento, que es lo que corría antes del campo. Ver
 * `Campana.tipo`.
 */
export const esObsequio = (): boolean => campana().tipo === OBSEQUIO;

/**
 * Si hay campaña viva EN ESTA SEDE, o sea algo que anunciar.
 *
 * Hace falta aparte de `reserva.promocion` porque los dos datos vienen de
 * sitios distintos y pueden no coincidir. `reserva.promocion` dice "a este
 * teléfono le toca" y se queda guardado en la reserva; la campaña sale de
 * `GET /config` de la sede. Desde que el 20% es solo de Suramericana, quien
 * se identifica allá y después abre el enlace de otra sede llega con el
 * `true` puesto y sin campaña que lo respalde.
 *
 * Sin esto, esa combinación pinta el recuadro de la condición vacío: un
 * marco con la estrella y ni una palabra adentro. Pasa igual en los minutos
 * entre el despliegue de la agenda y el de la web, y el día que la campaña
 * se acabe.
 *
 * Se mira el NOMBRE y no el porcentaje. Hasta diciembre de 2026 esto decía
 * `porcentaje > 0`, que era lo mismo mientras toda campaña rebajaba algo. Un
 * obsequio lleva el porcentaje en cero por obligación —ver `Campana.tipo`—,
 * así que con la regla vieja el banner del regalo no aparecía: la clienta
 * recibía la invitación por WhatsApp y entraba a una web que no le decía
 * nada. El nombre lo trae toda campaña viva y ninguna apagada.
 */
export const hayCampana = (): boolean => Boolean(campana().campana);

/**
 * Si la campaña cubre un servicio de ESA familia.
 *
 * Una campaña puede aplicar solo a unas familias —la de Suramericana de
 * diciembre de 2026 es el Full y los de color— y entonces el resto de la cita
 * se cobra a precio de lista. La lista la manda el backend en `GET /config`,
 * que es el mismo sitio de donde salen el porcentaje y las fechas: tener la
 * lista escrita acá sería garantizar que algún día la pantalla tache un
 * servicio que la caja va a cobrar completo.
 *
 * Lista vacía —o ausente, que es la ventana entre los dos despliegues—
 * significa "a todo", que es lo que hacían las campañas antes de que el campo
 * existiera.
 *
 * Esto PINTA; no decide. Lo que se cobra lo reparte `Campana.repartir` en el
 * backend con esta misma lista.
 */
export const campanaCubre = (familia?: string | null): boolean => {
  const { familias } = campana();
  if (!familias?.length) return true;
  return familias.includes(String(familia ?? "").trim().toUpperCase());
};

/**
 * Si una cita de ESE día entra en la ventana de la campaña.
 *
 * Compara las fechas como texto `YYYY-MM-DD`, que ordena igual que la fecha y
 * no inventa una zona horaria: `new Date("2026-11-30")` es medianoche UTC, o
 * sea el 29 por la tarde en Medellín, y ahí el último día de la promoción se
 * caía solo para quien la estuviera usando.
 *
 * Es la misma regla que aplica `promocion.cubre()` en el backend, con las
 * mismas fechas, que vienen de él. La web la repite para PINTAR; quien decide
 * el precio es el servidor.
 */
export function cubreLaFecha(fecha: string | null): boolean {
  if (!fecha) return false;
  const { desde, hasta } = campana();
  return fecha >= desde && fecha <= hasta;
}

/**
 * Dónde transfiere la clienta el abono EN ESTA SEDE.
 *
 * Hasta el 2026-11-19 esto era una constante en `catalog.ts` con la cuenta de
 * Bancolombia y la llave Bre-B de Suramericana, escritas a mano. Con ocho
 * sedes abiertas eso dejó de ser un atajo y pasó a ser un error que mueve
 * plata: la clienta de Cali copiaba la cuenta de Medellín y transfería ahí.
 *
 * `null` sigue significando lo mismo que significaba allá —"esta forma de
 * pago no se ofrece", y su fila no se pinta—, y ahora además cubre el caso de
 * la sede a la que todavía nadie le cargó su cuenta. Que se vea vacío es a
 * propósito: el servidor prefiere no decir nada a decir la cuenta de otra.
 */
export const pagos = (): PagosSede => configAgenda().pagos;

/**
 * A qué WhatsApp escribe quien tiene una duda a mitad del flujo.
 *
 * El de la sede si lo tiene, y si no el de la marca. El respaldo es de la
 * marca y no de otra sede por lo mismo que los pagos: mandar a la clienta de
 * Cali a escribirle a Medellín resuelve menos que mandarla a un número
 * general donde alguien contesta.
 */
export function whatsappDeLaSede(): string {
  // Lee `CONFIG` directo y no `configAgenda()`, que lanza. Es el único que
  // puede preguntar ANTES de que la config llegue: el botón de ayuda también
  // acompaña la pantalla de error, que es justamente la de cuando no llegó. Y
  // es la pantalla donde más falta hace poder escribir.
  return CONFIG?.whatsapp || business.whatsappDudas;
}
