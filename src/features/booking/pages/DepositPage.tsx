import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { comprobanteApi, revisarArchivo } from "../../../api/comprobante";
import { pagos } from "../../../data/configAgenda";
import type { PagosSede } from "../../../types";
import { useApp } from "../../../context/AppContext";
import { useToast } from "../../../context/ToastContext";
import { PATHS } from "../../../router/paths";
import { abonoDe, calcularTotal, descuento, money, saldo } from "../../../lib/pricing";
import ValorConDescuento from "../ValorConDescuento";
import { MANDAR_CONTEXTO_META, obtenerContextoMeta, trackSchedule } from "../../../lib/metaPixel";
import { Button, Label, Sub, Title } from "../../../components/ui";
import { seleccionDeLaReserva } from "../../../lib/rastro";

/**
 * El abono y el comprobante.
 *
 * Subir la foto es lo que confirma la cita: no hay un botón más después. La
 * clienta paga, sube y queda agendada, que es lo que el flujo le prometió en
 * la pantalla anterior.
 *
 * Por eso el orden es estricto: primero la foto llega al bucket, y solo con
 * ella arriba se confirma la cita. Al revés quedaría una cita confirmada sin
 * comprobante, y eso la sede lo lee como una clienta que no pagó.
 *
 * Si la subida falla NO se avanza: se muestra el error y se puede reintentar
 * con la misma foto. Mandarla a "listo" con el comprobante perdido sería
 * decirle que está confirmada cuando la sede no tiene con qué verificarla.
 */
type Estado =
  | { fase: "vacio" }
  | { fase: "subiendo"; nombre: string; url: string }
  | { fase: "error"; nombre: string; url: string; archivo: File; mensaje: string };

export default function DepositPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { t, reserva, actualizar } = useApp();
  const total = calcularTotal(reserva);

  const [estado, setEstado] = useState<Estado>({ fase: "vacio" });
  const urlRef = useRef<string | null>(null);
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      // El blob de la miniatura se suelta al salir: cada foto que la clienta
      // cambia quedaría retenida en memoria hasta recargar.
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  function miniatura(f: File): string {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(f);
    urlRef.current = url;
    return url;
  }

  async function subir(f: File, url: string) {
    setEstado({ fase: "subiendo", nombre: f.name, url });
    try {
      const permiso = await comprobanteApi.permiso(f);
      await comprobanteApi.subir(permiso, f);
      // El contrato del backend: el cupo apartado y los `servicio_id` reales
      // del bloque. La fecha, la hora y a quién le toca ya viven en la
      // retención, así que mandarlos otra vez sería darle al navegador la
      // última palabra sobre un cupo que el servidor ya reservó.
      const cita = await comprobanteApi.confirmar(permiso.clave, {
        retencionId: reserva.retencionId!,
        servicioIds: total.servicioIds,
        // Lo que tenía escogido en pantalla, solo para el rastro. Va junto a
        // los ids a propósito: el valor está en poder comparar los dos.
        seleccion: seleccionDeLaReserva(reserva),
        contacto: {
          nombre: reserva.nombre,
          // Sin el "+": así los guarda la agenda.
          celular: `${reserva.pais}${reserva.tel}`.replace("+", ""),
          correo: reserva.correo || null,
        },
        // Las cookies de Meta, para que la copia del evento que manda el
        // backend por la Conversions API no llegue anónima. Apagado hasta que
        // el backend acepte el campo: mandar algo que no espera puede hacerle
        // rechazar la cita entera.
        meta: MANDAR_CONTEXTO_META ? obtenerContextoMeta() : undefined,
      });
      if (!vivo.current) return;

      // La conversión, acá y no en el clic del botón: un clic no es una cita.
      // Solo con el `citaId` en la mano hubo cita de verdad, y ese id es el
      // que deduplica contra el evento que manda el servidor.
      trackSchedule({
        servicio: total.labels.join(" + "),
        // Lo que de verdad se cobró, no el de lista: con el de lista, Meta
        // aprende a buscar clientas por un valor que el salón no facturó.
        precio: promo.total,
        ids: total.servicioIds,
        reservaId: cita.citaId,
      });

      actualizar({ comprobante: { nombre: f.name, url } });
      navigate(PATHS.done, { replace: true, state: { citaId: cita.citaId } });
    } catch {
      if (!vivo.current) return;
      setEstado({ fase: "error", nombre: f.name, url, archivo: f, mensaje: t("errSubir") });
    }
  }

  function recibir(f: File) {
    const problema = revisarArchivo(f);
    if (problema) return toast(problema === "tipo" ? t("errTipo") : t("errPeso"));
    void subir(f, miniatura(f));
  }

  async function copiar(clave: keyof PagosSede) {
    try {
      await navigator.clipboard.writeText(cuentas[clave] ?? "");
    } catch {
      /* sin permiso de portapapeles: el dato igual está a la vista */
    }
    toast(t("copiado"));
  }

  // Las cuentas de ESTA sede. Salen de `GET /config` y no de una constante:
  // hasta el multi-sede estaban escritas a mano y eran las de Suramericana,
  // así que la clienta de Cali copiaba la cuenta de Medellín.
  const cuentas = pagos();

  // Solo las formas de pago que de verdad existen. El filtro es la regla, no
  // un caso especial para el link: el día que la sede estrene o quite una, se
  // cambia el dato de la sede y esta pantalla se acomoda sola. También cubre
  // a la sede a la que todavía nadie le cargó su cuenta: no se le ofrece una
  // forma de pago que no es suya.
  // El descuento de la campaña, ya resuelto: acá la fecha YA está elegida, y
  // es lo que decide si entra o no. Es la última pantalla antes de pagar, que
  // es donde la cifra importa de verdad.
  const promo = descuento(reserva);

  // El banco va en el título y sale del dato de la sede: "Transferencia
  // Banco Caja Social". Sin banco queda "Transferencia" a secas, que es
  // honesto; con el banco escrito en la copia —como estuvo— la clienta de El
  // Restrepo veía "Bancolombia" sobre una cuenta de Caja Social.
  //
  // `titular` se pinta porque son cuentas a nombre de una persona. La app del
  // banco le muestra ese nombre antes de confirmar: verlo acá primero es la
  // diferencia entre comprobar un dato y desconfiar de la transferencia.
  //
  // El tipo de cuenta también sale de la sede. Estaba escrito acá —"Cuenta de
  // ahorros" para todas—, igual que el banco antes de que fuera por sede: una
  // sede con cuenta corriente mostraba el tipo equivocado encima del número
  // correcto, que es justo lo que hace dudar de una transferencia. Sin tipo no
  // se promete ninguno, en vez de adivinar el más común.
  const tipo =
    cuentas.tipo_cuenta === "ahorros"
      ? t("ahorros")
      : cuentas.tipo_cuenta === "corriente"
        ? t("corriente")
        : null;

  const filas = (
    [
      [
        "cuenta",
        [t("transferencia"), cuentas.banco].filter(Boolean).join(" "),
        tipo ? `${tipo} · ` : "",
        cuentas.titular ? `${t("aNombreDe")} ${cuentas.titular}` : null,
      ],
      ["llave", t("llave"), "", null],
    ] as Array<
      [clave: keyof PagosSede, titulo: string, prefijo: string, nota: string | null]
    >
  ).filter(([clave]) => cuentas[clave]);

  return (
    <>
      <Title style={{ marginTop: 14 }}>{t("abonoTitulo")}</Title>
      <Sub>{t("abonoSub")}</Sub>

      <div className="amount">
        <div>
          <div className="lbl">{t("abono")}</div>
          <div className="num">{money(abonoDe(reserva))}</div>
        </div>
        <div className="rest">{t("pagasSalon", { "%s": saldo(reserva, t("elResto")) })}</div>
      </div>

      {promo.aplica && promo.ahorro != null && (
        <div className="promo-aplicado">
          <span>
            {/* El porcentaje solo cuando baja TODO el bloque. Con una campaña
                que cubre unas familias y no otras, "−20%" al lado de un
                ahorro que es el 20% de una parte deja a la clienta haciendo
                una cuenta que no da. Ver `descuento().parcial`. */}
            <b>{t("promoAplicado")}{promo.parcial ? "" : ` −${promo.porcentaje}%`}</b>{" "}
            <span className="tachado">{t("promoAntes", { "%s": total.precio })}</span>
          </span>
          <b>{t("promoAhorras", { "%s": money(promo.ahorro) })}</b>
        </div>
      )}

      <Label>{t("comoPagar")}</Label>
      <div className="pay">
        {filas.map(([clave, titulo, prefijo, nota]) => (
          <div className="prow" key={clave}>
            <div>
              <div className="pm">{titulo}</div>
              <div className="pd">
                {prefijo}
                <span className="pv">{cuentas[clave]}</span>
              </div>
              {nota && <div className="pd">{nota}</div>}
            </div>
            <Button variant="ghost" size="sm" onClick={() => copiar(clave)}>{t("copiar")}</Button>
          </div>
        ))}
      </div>

      <Label>{t("subirTitulo")}</Label>

      {estado.fase === "vacio" ? (
        <>
          <label className="drop" htmlFor="i-file">
            <div className="di">📷</div>
            <div className="dt">{t("subirDrop")}</div>
            <div className="ds">{t("subirHint")}</div>
          </label>
          <input
            id="i-file" type="file" accept="image/*" style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              // Se limpia el input para que elegir la MISMA foto otra vez
              // vuelva a disparar el change después de un error.
              e.target.value = "";
              if (f) recibir(f);
            }}
          />
        </>
      ) : (
        <>
          <div className="thumb">
            <img src={estado.url} alt="" />
            <div>
              <div className="tn">{estado.nombre}</div>
              <div className="tm">
                {estado.fase === "subiendo" ? t("subiendo") : estado.mensaje}
              </div>
            </div>
          </div>
          {estado.fase === "error" && (
            <div className="stack" style={{ marginTop: 10 }}>
              <Button onClick={() => void subir(estado.archivo, estado.url)}>{t("reintentar")}</Button>
              <Button variant="ghost" onClick={() => setEstado({ fase: "vacio" })}>{t("cambiarFoto")}</Button>
            </div>
          )}
        </>
      )}

      {/* El total queda a la vista mientras paga: es el número que va a comparar */}
      <p className="note">
        {total.labels.join(" + ")} ·{" "}
        <ValorConDescuento reserva={reserva} precioDeLista={total.precio} />
      </p>
    </>
  );
}
