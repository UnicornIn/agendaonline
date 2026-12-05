import { campana, esObsequio, hayCampana } from "../../data/configAgenda";
import { useApp } from "../../context/AppContext";

/**
 * El beneficio de la campaña de reactivación, visible en todo el flujo.
 *
 * Va en el marco y no en una pantalla porque la clienta tiene que verlo desde
 * que se identifica hasta que abona: si solo estuviera en el menú, se le
 * olvidaría justo donde decide el precio.
 *
 * Aparece SOLO si el backend dijo que a este teléfono le toca
 * (`reserva.promocion`, que sale de `POST /clienta/historial`). Nunca se
 * deduce acá: anunciar un descuento que el servidor no va a aplicar es
 * prometerle plata a alguien que no la tiene.
 *
 * El título y el detalle vienen del backend, con las mismas palabras que
 * acompañan la regla que él aplica al cobrar. En inglés se traducen acá
 * porque el backend solo los manda en español.
 *
 * Este banner es lo ÚNICO que anuncia una campaña de obsequio. Un descuento
 * se nota además en los precios tachados; un regalo no toca ninguna cifra, y
 * si el banner no aparece la clienta no se entera de nada. Por eso
 * `hayCampana` mira el nombre de la campaña y no el porcentaje, que en un
 * obsequio es cero.
 *
 * Vive DENTRO de la sección que scrollea, así que se va con el contenido al
 * bajar y vuelve al subir. Ver el comentario en `AppLayout`.
 */
export default function BannerPromocion() {
  const { lang, reserva, t } = useApp();
  if (!reserva.promocion) return null;

  // Sin campaña en ESTA sede no hay nada que anunciar: el backend deja de
  // mandarla y el banner desaparece solo. Ver `hayCampana`.
  if (!hayCampana()) return null;

  const { titulo, detalle, familias } = campana();
  // En inglés el texto sale de i18n, y hay cuatro: una campaña limitada a
  // unas familias no puede anunciarse como "all our services", y un obsequio
  // no puede anunciarse como un porcentaje.
  const parcial = Boolean(familias?.length);
  const detalleEn = esObsequio()
    ? t(parcial ? "promoDetalleObsequioParcial" : "promoDetalleObsequio")
    : t(parcial ? "promoDetalleParcial" : "promoDetalle");

  return (
    <div className="promo" role="status">
      <span className="pin" aria-hidden="true">★</span>
      <div>
        {/* El titulo en su propia linea. Pegado al detalle se leia como una
            sola frase sin verbo: "Tienes un beneficio especial 20% de
            descuento en todos nuestros servicios." */}
        <b>{lang === "es" ? titulo : t("promoTitulo")}</b>
        <span>{lang === "es" ? detalle : detalleEn}</span>
      </div>
    </div>
  );
}
