import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  anclaGrupo, buscarServicio, ETIQUETA_GRUPO, NOTA_GRUPO, ORDEN_GRUPOS,
  seOfreceEnModo, serviciosDelGrupo,
} from "../../../data/catalog";
import { useApp } from "../../../context/AppContext";
import { PATHS } from "../../../router/paths";
import {
  BlockNote, GroupLabel, HeroCard, Html, LinkButton, Note, OptionRow, Stack, Sub, Title,
} from "../../../components/ui";

/**
 * El menú completo, agrupado como el salón habla de sus servicios.
 *
 * Si ya sabemos el diagnóstico —porque la clienta entró con su historial— se
 * dice y no se vuelve a preguntar, con un escape por si el cabello cambió. Es
 * la diferencia entre dos toques y seis para quien ya vino.
 *
 * El menú tampoco es el mismo para las dos. Quien entra por "cita primera
 * vez" no ve los servicios que sin un punto de comparación se escogen mal
 * —el corte seco, hoy—: ver `seOfreceEnModo`.
 */
export default function MenuPage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { t, lang, reserva, actualizar } = useApp();

  // El historial puede mandar aquí apuntando a un grupo ("era de uñas, escoge
  // cuál"). Sin esto el menú abre arriba del todo y le toca buscar.
  useEffect(() => {
    if (!hash) return;
    const destino = document.getElementById(hash.slice(1));
    destino?.scrollIntoView({ block: "start" });
  }, [hash]);

  // El Full se busca por su GRUPO y no por un id escrito a mano. El id lo
  // pone `PRESENTACION` y cambia con la familia: la agenda privada de
  // la agenda privada ofrece la familia `FULL`, cuyo id es otro. Con el id
  // quemado, ese menú salía VACÍO —la tarjeta no encontraba su servicio y el
  // grupo está excluido de la lista de abajo—, y sin un error que lo dijera.
  //
  // El filtro de modo va acá también, no solo abajo: si algún día el Full no
  // se le ofreciera a quien viene por primera vez, la tarjeta lo seguiría
  // mostrando.
  const full = serviciosDelGrupo("Servicio Full").filter((s) =>
    seOfreceEnModo(s, reserva.modo)
  )[0];
  const otrosGrupos = ORDEN_GRUPOS.filter((g) => g !== "Servicio Full");
  const etiqueta = (g: string) => ETIQUETA_GRUPO[lang][g] ?? g;
  const plastTxt = reserva.plast === "pa" ? t("soloSe").toLowerCase() : t("ayuda").toLowerCase();

  /**
   * Un servicio con matriz necesita el diagnostico COMPLETO.
   *
   * Puede venir a medias: de algunos servicios viejos se deduce la densidad y
   * no la plasticidad. Antes solo se miraba la densidad, asi que esas clientas
   * llegaban al detalle sin escalon y de ahi a una fecha sin horas.
   */
  function elegir(id: string) {
    const s = buscarServicio(id);
    actualizar({ svc: id, extras: [] });
    if (!s?.matriz) return navigate(PATHS.detail);
    if (!reserva.dens) return navigate(PATHS.density);
    // Sin eje de plasticidad el diagnostico YA esta completo con la densidad.
    navigate(reserva.plast || s.sinPlasticidad ? PATHS.detail : PATHS.plasticity);
  }

  return (
    <>
      <Title style={{ marginTop: 14 }}>{t("menuTitulo")}</Title>
      <Sub>{t("menuSub")}</Sub>

      {reserva.dens && (
        <BlockNote icon="✓">
          <Html
            html={
              reserva.plast
                ? t("yaDiag", { "%d": reserva.dens.toLowerCase(), "%p": plastTxt })
                : t("yaDiagDens", { "%d": reserva.dens.toLowerCase() })
            }
          />
          <LinkButton
            style={{ textAlign: "left", padding: "5px 0 0", width: "auto" }}
            onClick={() => actualizar({ dens: null, plast: null })}
          >
            {t("cambio")}
          </LinkButton>
        </BlockNote>
      )}

      {full && (
        <div style={{ marginTop: 14 }}>
          <HeroCard
            tag={etiqueta("Servicio Full")}
            name={full.nombre}
            desc={full.incluye ?? ""}
            price={full.precio ?? ""}
            cta={t("verDetalle")}
            onClick={() => elegir(full.id)}
          />
        </div>
      )}

      {otrosGrupos.map((grupo) => {
        // El filtro va ANTES del `if (!lista.length)`: si un grupo se queda
        // sin servicios para quien entra por primera vez, se va entero y no
        // deja el título colgado sobre una lista vacía.
        const lista = serviciosDelGrupo(grupo).filter((s) => seOfreceEnModo(s, reserva.modo));
        if (!lista.length) return null;
        return (
          <div key={grupo} id={anclaGrupo(grupo)} style={{ scrollMarginTop: 72 }}>
            <GroupLabel>{etiqueta(grupo)}</GroupLabel>
            {NOTA_GRUPO[grupo] && (
              <p className="sub" style={{ margin: "-4px 0 10px", fontSize: 13 }}>{NOTA_GRUPO[grupo]}</p>
            )}
            <Stack>
              {lista.map((s) => (
                <OptionRow key={s.id} title={s.nombre} desc={s.desc} price={s.precio} onClick={() => elegir(s.id)} />
              ))}
            </Stack>
          </div>
        );
      })}

      <Note style={{ marginTop: 22 }}>{t("variaPrecio")}</Note>
    </>
  );
}
