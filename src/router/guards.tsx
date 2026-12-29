import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { PATHS, type AppPath } from "./paths";
import { buscarServicio } from "../data/catalog";
import { calcularTotal } from "../lib/pricing";
import type { Reserva } from "../types";

interface RequireReservaProps {
  /** Campos de la reserva que deben existir para entrar a este paso */
  requires?: ReadonlyArray<keyof Reserva>;
  fallback?: AppPath;
  children: ReactNode;
}

/**
 * Evita entrar a un paso sin los datos previos: un deep link, un refresh sin
 * sesión, o el botón atrás después de reiniciar. Sin esto la pantalla de
 * confirmación se pintaría sin servicio y reventaría al calcular el total.
 */
export function RequireReserva({ requires = [], fallback = PATHS.menu, children }: RequireReservaProps) {
  const { reserva } = useApp();
  const falta = requires.some((k) => reserva[k] == null || reserva[k] === "");
  return falta ? <Navigate to={fallback} replace /> : <>{children}</>;
}

/**
 * Evita seguir con un servicio escogido al que le falta el diagnóstico.
 *
 * `RequireReserva(["svc"])` solo mira que haya servicio. No alcanza: un
 * servicio CON matriz necesita además densidad —y plasticidad, si tiene ese
 * eje— para resolverse a una fila del catálogo, que es lo único que la agenda
 * sabe agendar. Sin eso `calcularTotal` devuelve la lista vacía y la reserva
 * no tiene qué mandar.
 *
 * La forma de llegar acá es el enlace de "cambiar diagnóstico" del menú:
 * borra densidad y plasticidad y deja puestos el servicio y los adicionales.
 * Quien después avanza con el botón de adelante del navegador —en vez de
 * volver a escoger servicio, que es lo que limpia los adicionales— cae en
 * este estado. El 2026-12-28 terminó en una cita con una nivelación de color
 * sola, sin el color debajo.
 *
 * Se devuelve al paso que falta y no al menú: el servicio ya lo escogió, lo
 * que falta es el diagnóstico, y mandarla al menú le haría empezar de nuevo.
 */
export function RequireDiagnostico({ children }: { children: ReactNode }) {
  const { reserva } = useApp();
  const s = buscarServicio(reserva.svc);

  if (!s || calcularTotal(reserva).servicioIds.length > 0) return <>{children}</>;

  // Mismo orden que `MenuPage.elegir`, para que las dos puertas al
  // diagnóstico pregunten lo mismo en el mismo orden.
  if (!s.matriz) return <Navigate to={PATHS.menu} replace />;
  if (!reserva.dens) return <Navigate to={PATHS.density} replace />;
  if (!reserva.plast && !s.sinPlasticidad) {
    return <Navigate to={PATHS.plasticity} replace />;
  }
  // Diagnóstico completo y aun así sin fila: la combinación no se presta.
  return <Navigate to={PATHS.menu} replace />;
}
