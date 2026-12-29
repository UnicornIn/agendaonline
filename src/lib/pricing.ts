import { adicionalesDe, buscarServicio } from "../data/catalog";
import { abono, campana, campanaCubre, cubreLaFecha, esObsequio } from "../data/configAgenda";
import type { Densidad, Plasticidad, Reserva, Resuelto, Servicio, Total } from "../types";

/* =========================================================
   Precio y tiempo

   Funciones puras: reciben el catálogo ya resuelto y la reserva, y devuelven
   números. No saben de pantallas ni de idioma, y por eso el mismo cálculo
   sirve para el menú, el detalle, la confirmación y la ruta con agente.

   La regla que ordena todo: con diagnóstico el valor es EXACTO y sale de la
   matriz; sin diagnóstico es un rango y se dice que es aproximado. Mostrar un
   rango como si fuera el valor final es lo que termina en una discusión en la
   caja del salón.
   ========================================================= */

export const money = (n: number): string => "$" + n.toLocaleString("es-CO");

/** "$145.000" -> 145000. Devuelve null cuando es un rango o un texto. */
export function aNumero(precio?: string): number | null {
  const limpio = String(precio ?? "").replace(/\./g, "");
  // Un rango ("$50.000 - $90.000") trae dos números: no es un valor, es un
  // intervalo, y sumarlo a un total daría una cifra que nadie va a cobrar.
  if ((limpio.match(/\d+/g) ?? []).length !== 1) return null;
  const m = limpio.match(/\d+/);
  return m ? Number(m[0]) : null;
}

/** "2h 30min" -> 150. "+45 min" -> 45. "No agrega tiempo" -> null. */
export function aMinutos(texto?: string): number | null {
  if (!texto) return null;
  const s = String(texto).toLowerCase();
  const h = s.match(/(\d+)\s*h/)?.[1];
  const m = s.match(/(\d+)\s*m/)?.[1];
  const total = Number(h ?? 0) * 60 + Number(m ?? 0);
  return total || null;
}

export function hhmm(mins: number): string {
  const h = Math.floor(mins / 60);
  const r = mins % 60;
  // Varios servicios bajan de la hora: "0h 40min" se lee como un error de la
  // página, no como cuarenta minutos.
  if (!h) return `${r} min`;
  return r ? `${h}h ${r}min` : `${h}h`;
}

/**
 * El precio y el tiempo de un servicio para un diagnóstico dado.
 *
 * Sin diagnóstico —o con uno que su matriz no cubre— cae al rango del
 * catálogo y marca `exacto: false`, que es lo que las pantallas usan para
 * decir "duración aproximada" en vez de "tu valor".
 */
export function resolver(
  s: Servicio | undefined,
  dens: Densidad | null,
  plast: Plasticidad | null
): Resuelto {
  if (!s) return { precio: "", n: null, mins: null, exacto: false, servicioId: null };

  // `plast` puede faltar legítimamente: una familia sin ese eje —el color—
  // nunca lo pregunta, y exigirlo acá la dejaba resolviendo por el camino del
  // rango, o sea sin `servicioId`, o sea sin poder agendarse.
  if (s.matriz && dens && (plast || s.sinPlasticidad)) {
    const fila = s.matriz.find((r) => r.d === dens);
    if (fila) {
      // Sin eje, la única columna viva es P.A. Ver `armarMatriz`.
      const esPb = plast === "pb";
      const precio = esPb ? fila.pb : fila.pa;
      const tiempo = esPb ? fila.tb : fila.ta;
      const servicioId = esPb ? fila.idB : fila.idA;
      // "N/A" es una combinación que la casa no presta, no un precio.
      if (precio && precio.toUpperCase() !== "N/A") {
        return {
          precio,
          n: aNumero(precio),
          mins: aMinutos(tiempo),
          exacto: true,
          servicioId: servicioId ?? null,
        };
      }
    }
  }
  // Sin diagnóstico no hay id: la agenda no sabe qué es "el Full" a secas, y
  // cada densidad y plasticidad es un servicio suyo distinto. Los servicios
  // sin matriz sí lo traen, porque ahí no hay nada que preguntar.
  return {
    precio: s.precio ?? "",
    // `aNumero` y no `null`: un servicio sin matriz tiene UN precio, no un
    // rango, y si acá queda null los adicionales no se le suman —el botón de
    // la pantalla de adicionales mostraba el valor pelado del servicio— y
    // `saldo` no sabe decir cuánto queda por pagar. Para los que sí tienen
    // matriz, `s.precio` es el rango y `aNumero` sigue devolviendo null.
    n: aNumero(s.precio),
    mins: aMinutos(s.tiempo),
    exacto: false,
    servicioId: s.matriz ? null : (s.servicioId ?? null),
  };
}

type ParaCobrar = Pick<Reserva, "svc" | "dens" | "plast" | "extras" | "corte">;

/** Lo mismo más lo que hace falta para saber si le toca el descuento: si está
 *  invitada y qué día es la cita. */
type ParaCobrarConFecha = ParaCobrar & Pick<Reserva, "promocion" | "fecha">;

/**
 * El total del bloque: el servicio principal más cada adicional.
 *
 * Un adicional con precio en rango vuelve `exacto` falso para todo el bloque.
 * Es deliberado: el total de una suma donde un sumando es un intervalo
 * también es un intervalo, y presentarlo como cifra cerrada sería inventarlo.
 */
export function calcularTotal(reserva: ParaCobrar): Total {
  const s = buscarServicio(reserva.svc);
  const base = resolver(s, reserva.dens, reserva.plast);

  let n = base.n;
  let mins = base.mins ?? 0;
  let exacto = base.exacto;
  const labels = s ? [s.nombre] : [];
  // El principal va primero: es el que manda en la duración del bloque.
  const servicioIds = base.servicioId ? [base.servicioId] : [];

  /**
   * Hay servicio escogido pero la matriz no lo resolvió: falta el diagnóstico.
   *
   * Pasa cuando la clienta borra la densidad desde el menú —el enlace de
   * "cambiar diagnóstico"— y sigue adelante sin volver a escoger. El
   * principal se queda sin `servicioId` y, si no fuera por lo de abajo, la
   * lista viajaría con PUROS adicionales: el 2026-12-28 se agendó así una
   * nivelación de color sola, que es un recargo que no se vende suelto, y la
   * clienta pagó el abono por algo que no era un servicio.
   */
  const sinResolver = s != null && base.servicioId == null;

  for (const nombre of reserva.extras) {
    const a = adicionalesDe(s).find((x) => x.n === nombre);
    if (!a) continue;
    labels.push(a.n);
    if (a.servicioId) servicioIds.push(a.servicioId);
    const precio = aNumero(a.p);
    if (precio != null && n != null) n += precio;
    else if (precio == null) exacto = false;
    mins += aMinutos(a.t) ?? 0;
  }

  // Acá NO se agrega nada por el corte con máquina. Cortar con máquina no es
  // un servicio que el salón venda —no tiene precio ni duración—, es algo que
  // unas personas saben hacer. Lo que la respuesta cambia es a QUIÉN se puede
  // escoger, y eso se resuelve en la pantalla de fecha. Ver
  // `config.profesionalesMaquina`.

  return {
    n, mins, exacto,
    precio: n != null ? money(n) : base.precio || "—",
    tiempo: mins ? hhmm(mins) : "",
    labels,
    // Sin principal resuelto no se manda nada: un bloque de adicionales
    // sueltos no es una cita. Los `labels` y el precio SÍ se devuelven, que
    // es lo que la pantalla necesita para seguir mostrando lo elegido
    // mientras `RequireDiagnostico` la manda a completar el diagnóstico.
    servicioIds: sinResolver ? [] : servicioIds,
    servicioId: base.servicioId ?? null,
  };
}

/**
 * Lo que se abona por ESTE bloque. Lo decide el servicio PRINCIPAL.
 *
 * Los adicionales NO cuentan, aunque traigan una categoría más cara. Antes sí
 * contaban, y dejaba esto: una clienta que agenda un corte de $110.000 y le
 * agrega la asesoría de color —$39.000, un adicional que ni siquiera alarga
 * la cita— pasaba de abonar $50.000 a abonar $90.000. Casi el total del
 * servicio, por un extra. El abono aparta el cupo, y el cupo es el del
 * principal; los $90.000 son para cuando el principal ES de color, que es
 * cuando hay que comprar tinte antes de que llegue.
 *
 * Decisión de operación del 2026-11-13. El backend hace la misma cuenta en
 * `_abono_de`: si se cambia una, se cambia la otra, o la pantalla promete un
 * abono distinto del que se le va a cobrar.
 *
 * El abono NO se rebaja con la promoción: aparta el cupo, no es una fracción
 * del servicio. Lo que baja es el saldo.
 */
export function abonoDe(reserva: ParaCobrar): number {
  return abono([buscarServicio(reserva.svc)?.categoria]);
}

/**
 * El descuento de la campaña aplicado a este bloque, si corresponde.
 *
 * Dos condiciones, las mismas que mira el backend al cobrar: que esté
 * invitada y que la CITA caiga en la ventana. Mientras no haya fecha elegida
 * `aplica` es falso y se muestra el precio normal — que es lo correcto, porque
 * todavía no se sabe si va a haber descuento.
 *
 * Una campaña de obsequio nunca aplica acá: el regalo se entrega en el salón
 * y el precio no se mueve. Ver `esObsequio`.
 *
 * Esto PINTA; no decide. El precio que se cobra lo calcula el servidor en
 * `POST /cita` con las mismas dos condiciones. Si los dos no coincidieran, el
 * que manda es el servidor, y por eso el porcentaje y las fechas vienen de él.
 */
export function descuento(reserva: ParaCobrarConFecha): {
  aplica: boolean;
  porcentaje: number;
  /** El total ya rebajado, o null si no hay cifra exacta todavía. */
  total: number | null;
  /** Lo que se ahorra, para poder decirlo. */
  ahorro: number | null;
  /**
   * Si el descuento alcanza a una parte del bloque y no a todo.
   *
   * Lo usa la pantalla del abono para no anunciar "−20%": el bloque completo
   * no baja un 20% cuando la mitad se cobra entera, y poner el número al lado
   * del ahorro deja a la clienta haciendo una cuenta que no da.
   */
  parcial: boolean;
} {
  const { porcentaje } = campana();
  const t = calcularTotal(reserva);

  // Un obsequio no rebaja nada: se entrega en el salón y la clienta paga lo
  // de lista. Sale por acá, antes de cualquier cuenta, para que ninguna
  // pantalla tache un precio ni anuncie un ahorro que no existe. El banner
  // no depende de esto y sigue apareciendo: ver `BannerPromocion`.
  if (esObsequio()) {
    return { aplica: false, porcentaje: 0, total: t.n, ahorro: null, parcial: false };
  }

  const invitada = Boolean(reserva.promocion) && cubreLaFecha(reserva.fecha);
  if (!invitada || t.n == null) {
    return { aplica: invitada, porcentaje, total: t.n, ahorro: null, parcial: false };
  }

  // Sobre qué se calcula: las líneas que la campaña cubre, no el bloque. Con
  // una campaña sin lista son la misma cosa y esto da lo de siempre.
  const cubierto = subtotalConCampana(reserva);

  // Invitada, en la ventana, y ni un servicio de la campaña: pasa de verdad
  // —la invitada que viene por las uñas— y el descuento es cero. Decir
  // "beneficio aplicado, ahorras $0" es peor que no decir nada, así que acá
  // `aplica` es falso y las pantallas muestran el precio normal. El backend
  // llega a lo mismo: `repartir` devuelve vacío y la cita no queda marcada.
  if (cubierto <= 0) {
    return { aplica: false, porcentaje, total: t.n, ahorro: null, parcial: false };
  }

  // El mismo redondeo que `promocion.con_descuento` del backend, para que la
  // cifra de la pantalla y la de la cita sean la misma.
  const ahorro = Math.round((cubierto * porcentaje) / 100);
  return {
    aplica: true,
    porcentaje,
    total: t.n - ahorro,
    ahorro,
    parcial: cubierto < t.n,
  };
}

/**
 * Lo que de este bloque entra en la campaña, en pesos.
 *
 * Línea por línea y no sobre el total, porque una campaña puede cubrir unas
 * familias y no otras: una cita de Full + uñas con la campaña de Suramericana
 * rebaja el Full y cobra las uñas completas. Es la misma cuenta que hace
 * `Campana.repartir` en el backend, y la llave es la misma —la familia—, así
 * que lo que la pantalla tacha es lo que la caja cobra.
 *
 * Devuelve 0 cuando no hay nada cubierto, y el total del bloque cuando la
 * campaña no tiene lista. Solo se llama con precios exactos: quien llama ya
 * comprobó que el bloque no es un rango.
 */
function subtotalConCampana(reserva: ParaCobrar): number {
  const s = buscarServicio(reserva.svc);
  const base = resolver(s, reserva.dens, reserva.plast);

  let n = campanaCubre(s?.familia) ? base.n ?? 0 : 0;

  for (const nombre of reserva.extras) {
    const a = adicionalesDe(s).find((x) => x.n === nombre);
    if (!a || !campanaCubre(a.familia)) continue;
    n += aNumero(a.p) ?? 0;
  }
  return n;
}

/** El total que de verdad se va a cobrar: con descuento si le toca. */
export const totalACobrar = (reserva: ParaCobrarConFecha): number | null =>
  descuento(reserva).total;

/** Lo que queda por pagar en el salón después del abono */
export function saldo(reserva: ParaCobrarConFecha, textoSiNoExacto: string): string {
  const total = totalACobrar(reserva);
  return total != null ? money(total - abonoDe(reserva)) : textoSiNoExacto;
}
