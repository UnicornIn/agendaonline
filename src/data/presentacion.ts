import type { Lang } from "../types";

/* =========================================================
   Cómo se presenta cada familia del catálogo

   La agenda sabe qué servicios hay, cuánto valen, cuánto duran y quién los
   presta. Lo que NO sabe es cómo contarlos: la descripción, el "qué incluye",
   las notas, en qué grupo del menú van y qué adicionales se ofrecen con cada
   uno. Eso no está en ninguna base y por eso vive acá.

   La llave es la FAMILIA que manda el backend en `ejes.familia`, no el nombre
   ni el id. El nombre cambia cuando operación lo reescribe y el id cambia por
   cada combinación de densidad y plasticidad; la familia es lo único estable.

   Una familia que el backend mande y que no esté acá NO se ofrece en la web.
   Es a propósito: un servicio nuevo aparece en la agenda sin descripción ni
   grupo, y mostrarlo suelto al final del menú se ve como un error. Queda
   registrado en consola para que alguien lo agregue.
   ========================================================= */

export interface Presentacion {
  /** El id corto que usan las URLs y la reserva. Estable, lo elegimos acá. */
  id: string;
  grupo: string;
  /** Orden dentro del grupo */
  orden: number;
  /** Cómo se llama en la web, que no siempre es como se llama en la agenda */
  nombre: string;
  desc?: string;
  incluye?: string;
  nota?: string;
  /** Las FAMILIAS que se ofrecen como adicional de este servicio, en orden.
   *  Su precio y su duración salen del backend, igual que los principales. */
  adicionales?: string[];
  /**
   * Si el servicio lleva corte, y por lo tanto hay que preguntar con qué se
   * hace. Vive acá y no en la agenda porque la agenda no guarda qué contiene
   * un servicio: sabe su nombre, su precio y su duración, nada más.
   */
  requiereCorte?: boolean;
}

/** El adicional que es un corte, para preguntar también cuando se agrega suelto. */
export const ADICIONAL_CORTE = "Corte";

/**
 * Familias que la agenda tiene y la web no ofrece, a propósito.
 *
 * La ozonoterapia suelta ($100.000, 45 min) es la tarifa de cuando se agenda
 * sola, con su lavado y su secado aparte. En la web siempre va encima de otro
 * servicio, así que la que se ofrece es `OZONOTERAPIA COMBO`. Sin esta lista,
 * la suelta se vería como una familia que a la web se le olvidó presentar y
 * avisaría en consola en cada carga.
 */
export const NO_SE_OFRECEN = new Set<string>(["OZONOTERAPIA"]);

/**
 * Familias que solo se le ofrecen a quien YA vino al salón.
 *
 * `SOLO CORTE` es corte seco: sin lavado, sin definición y sin secado. A
 * quien ya conoce la casa eso le dice algo; a quien entra por "cita primera
 * vez" le parece el servicio barato de la lista y lo escoge por eso. Llega
 * esperando salir con el cabello hecho y sale con el cabello cortado y
 * nada más, que es lo que la nota del servicio avisa y nadie lee.
 *
 * No se cobra distinto ni se esconde del catálogo: en la agenda sigue
 * existiendo y quien ya es clienta lo sigue viendo en el menú. Lo único que
 * cambia es que no se le propone a quien no tiene con qué compararlo.
 *
 * La llave es la FAMILIA, igual que todo lo demás de este archivo: el id
 * cambia por densidad y plasticidad, y el nombre lo reescribe operación.
 */
export const SOLO_PARA_QUIEN_YA_VINO = new Set<string>(["SOLO CORTE"]);

/** Cómo se muestra un adicional, cuando su nombre de agenda no se entiende. */
export const NOMBRE_ADICIONAL: Record<string, string> = {
  "DETOX": "Detox",
  "OZONOTERAPIA COMBO": "Ozonoterapia",
  "MASCARILLA COMBO": "Mascarilla (incluye lavado)",
  "ASESORIA DE COLOR": "Asesoría de color",
  "NIVELACION DE COLOR": "Nivelación de color",
  "DECAPADO/EXTRACCION": "Decapado o extracción de negros o rojos",
  "BARBA Y CEJAS": "Barba y cejas",
  "LAVADO": "Lavado",
  "SECADO": "Secado",
  "PEINADO SENCILLO": "Peinado sencillo",
  "CORTE COMBO": "Corte",
  "DEFINICION SENCILLA COMBO": "Definición sencilla (incluye lavado)",
};

export const PRESENTACION: Record<string, Presentacion> = {
  "COMPLETO": {
    requiereCorte: true,
    id: "full", grupo: "Servicio Full", orden: 10, nombre: "Servicio Full",
    desc: "El servicio más completo de la casa: resuelve el cabello entero en una sola cita.",
    incluye: "Corte, lavado, Tratamiento HNH, evaluación y asesoría completa que se envía por correo, definición detallada, secado 100%",
    nota: "*no aplica para cabellos en transición.",
    adicionales: ["OZONOTERAPIA COMBO", "ASESORIA DE COLOR", "DETOX"],
  },
  "SOLO CORTE": {
    requiereCorte: true,
    id: "m-corte", grupo: "Mujeres", orden: 10, nombre: "Solo corte",
    desc: "Corte de forma o puntas.",
    incluye: "No incluye lavado, ni definición, ni secado",
    nota: "No aplica para cabello afro ni para plasticidad baja: en esos casos el corte va dentro de un servicio completo.",
    adicionales: ["LAVADO", "DEFINICION SENCILLA COMBO", "SECADO", "MASCARILLA COMBO", "OZONOTERAPIA COMBO", "ASESORIA DE COLOR", "DETOX"],
  },
  "CORTE + DEFINICION SENCILLA": {
    requiereCorte: true,
    id: "m-corte-def", grupo: "Mujeres", orden: 20, nombre: "Corte + definición sencilla",
    desc: "Cualquier corte + definición sencilla.",
    incluye: "Corte + definición sencilla, secado al 70%",
    nota: "*no aplica para afro ni plasticidades bajas.",
    adicionales: ["OZONOTERAPIA COMBO", "MASCARILLA COMBO", "DETOX", "ASESORIA DE COLOR"],
  },
  "DEFINICION SENCILLA": {
    id: "def-sencilla", grupo: "Definición", orden: 10, nombre: "Definición sencilla",
    desc: "La definición rápida, sobre cabello que llega listo.",
    incluye: "Definición, secado al 80%",
    nota: "*No aplica para plasticidades bajas ni cabello afro. Debes traer el cabello limpio y desenredado.",
    adicionales: ["DETOX"],
  },
  "SOLO DEFINICION": {
    id: "definicion", grupo: "Definición", orden: 20, nombre: "Definición detallada",
    desc: "Definición detallada sin corte.",
    incluye: "Lavado, definición detallada, secado al 100%",
    adicionales: ["OZONOTERAPIA COMBO", "PEINADO SENCILLO", "ASESORIA DE COLOR", "DETOX"],
  },
  "TRATAMIENTO HNH + VAPOR OZONO": {
    id: "hnh", grupo: "Tratamiento", orden: 10, nombre: "Tratamiento HNH + vapor ozono",
    desc: "La ruta de recuperación para un cabello maltratado.",
    incluye: "Diagnóstico de daño, lavado, tratamiento, definición sencilla, secado al 50%",
    adicionales: ["CORTE COMBO", "ASESORIA DE COLOR", "DETOX"],
  },
  "TRANSICION GRAN CORTE": {
    requiereCorte: true,
    id: "t-gran-corte", grupo: "Transición", orden: 10,
    nombre: "Gran corte + definición + tratamiento",
    desc: "Para dejar la transición atrás de una vez.",
    incluye: "Corte, lavado, Tratamiento HNH, evaluación y asesoría completa que se envía por correo, definición detallada, secado 100%",
    adicionales: ["DETOX"],
  },
  "TRANSICION DOBLE TEXTURA": {
    requiereCorte: true,
    id: "t-completo", grupo: "Transición", orden: 20, nombre: "Transición con doble textura",
    desc: "Acompaña el rizo mientras crece, con las dos texturas trabajadas.",
    incluye: "Corte, lavado, mascarilla, definición detallada en la parte rizada, definición detallada en la parte lisa, asesoría, secado",
    adicionales: ["DETOX"],
  },
  /* --- Color -------------------------------------------------------------
     Las tres familias varían SOLO por densidad: el backend manda
     `plasticidad: null` y la web se salta el paso 2. Ver `sinPlasticidad`.

     Los dos extras se ofrecen como adicionales de las tres y nunca sueltos:
     un decapado de $280.000 sin ningún color debajo no es algo que el salón
     venda, y la forma de que no se ofrezca es justamente no tener entrada
     propia acá. La nota dice que los confirma la colorista porque es verdad
     —se deciden viendo el cabello— y porque la clienta no tiene cómo saber
     si le hacen falta. */
  "COLOR TONO DIRECTO": {
    id: "c-tono-directo", grupo: "Color", orden: 10, nombre: "Color tono directo",
    desc: "Un solo tono parejo, sin decolorar.",
    incluye: "Asesoría de color, aplicación, lavado y secado",
    nota: "El valor depende de cuánto cabello hay. Si tu cabello tiene color anterior, la colorista puede recomendarte una nivelación o un decapado el día de la cita.",
    adicionales: ["NIVELACION DE COLOR", "DECAPADO/EXTRACCION"],
  },
  "CUBRIMIENTO DE CANAS": {
    id: "c-canas", grupo: "Color", orden: 20, nombre: "Cubrimiento de canas",
    desc: "Cobertura de canas respetando el rizo.",
    incluye: "Asesoría de color, aplicación, lavado y secado",
    nota: "El valor depende de cuánto cabello hay.",
    adicionales: ["NIVELACION DE COLOR", "DECAPADO/EXTRACCION"],
  },
  "BALAYAGE MORENA ILUMINADA": {
    id: "c-balayage", grupo: "Color", orden: 30, nombre: "Balayage morena iluminada",
    desc: "Iluminación a mano alzada, pensada para que crezca sin marcar raíz.",
    incluye: "Asesoría de color, decoloración, matizado, lavado y secado",
    nota: "El valor depende de cuánto cabello hay. Sobre cabello procesado la colorista puede recomendarte una nivelación o un decapado el día de la cita.",
    adicionales: ["NIVELACION DE COLOR", "DECAPADO/EXTRACCION"],
  },
  "CORTE HOMBRE": {
    requiereCorte: true,
    id: "h-corte", grupo: "Hombres", orden: 10, nombre: "Corte hombre",
    desc: "Solo corte, con tijera o máquina.",
    incluye: "Corte de cabello y laterales (base)",
    nota: "*No aplica para cabellos afro ni cabello largo.",
    adicionales: ["BARBA Y CEJAS", "DEFINICION SENCILLA COMBO", "MASCARILLA COMBO", "OZONOTERAPIA COMBO", "DETOX"],
  },
  "CORTE HOMBRE + DEFINICION SENCILLA": {
    requiereCorte: true,
    id: "h-corte-def", grupo: "Hombres", orden: 20, nombre: "Corte hombre + definición sencilla",
    desc: "El corte básico de hombre con definición sencilla, barba y cejas.",
    incluye: "Corte, lavado, definición sencilla, secado al 70%, barba y cejas",
    nota: "*no aplica para afro ni plasticidades bajas.",
    adicionales: ["MASCARILLA COMBO", "OZONOTERAPIA COMBO", "ASESORIA DE COLOR", "DETOX"],
  },
  // La familia de una agenda privada, hoy la de `/suramericana/delcy`. No se
  // ve en la agenda normal: el servidor la reserva para esa puerta —y a la
  // inversa, por esa puerta no se ofrece ninguna otra—, así que acá no hace
  // falta esconderla. Sin esta entrada el menú privado saldría vacío:
  // `construirCatalogo` descarta la familia que no conoce.
  //
  // El nombre no lleva el de nadie: es un servicio de la casa con otro
  // precio, y mañana puede ser de otra estilista. Quién lo presta lo decide
  // `solo_profesional` en la configuración de la sede, no el catálogo.
  //
  // Sin `adicionales` a propósito: esa agenda ofrece una cosa.
  "FULL": {
    requiereCorte: true,
    id: "full-privado", grupo: "Servicio Full", orden: 10, nombre: "Servicio Full",
    desc: "El servicio más completo de la casa: resuelve el cabello entero en una sola cita.",
    incluye: "Corte, lavado, Tratamiento HNH, evaluación y asesoría completa que se envía por correo, definición detallada, secado 100%",
    nota: "*no aplica para cabellos en transición.",
  },
  "COMPLETO HOMBRE": {
    requiereCorte: true,
    id: "h-full", grupo: "Hombres", orden: 30, nombre: "Servicio Full hombre",
    desc: "El servicio completo para hombre. Incluye barba y cejas.",
    incluye: "Corte, lavado, Tratamiento HNH, evaluación y asesoría completa que se envía por correo, definición detallada, secado 100%, barba y cejas",
    nota: "*puede incluir máquina. *no aplica para cabellos en transición.",
    adicionales: ["OZONOTERAPIA COMBO", "ASESORIA DE COLOR", "DETOX"],
  },
  "NINO 0 A 8": {
    requiereCorte: true,
    id: "n-0-8", grupo: "Niños", orden: 10, nombre: "Niños · 0 a 8 años",
    desc: "Corte + refrescado con definición sencilla.",
    incluye: "Corte + refrescado con definición sencilla",
  },
  "NINO 9 EN ADELANTE": {
    requiereCorte: true,
    id: "n-9", grupo: "Niños", orden: 30, nombre: "Niños · 9 años en adelante",
    desc: "Corte + definición sencilla.",
    incluye: "Lavado, corte + definición sencilla + secado al 70%",
  },
  "PEINADO SENCILLO": {
    id: "p-sencillo", grupo: "Peinados", orden: 10, nombre: "Peinado sencillo",
    desc: "Recogido lateral o trenza lateral.", incluye: "No incluye definición",
  },
  "PEINADO DE FIESTA": {
    id: "p-fiesta", grupo: "Peinados", orden: 20, nombre: "Peinado de fiesta",
    desc: "Semirecogido o recogido.", nota: "*no incluye lavado ni definición.",
  },
  "MAQUILLAJE SOCIAL": {
    id: "mq-social", grupo: "Maquillaje", orden: 10, nombre: "Maquillaje social",
    desc: "Para eventos.",
  },
  "MAQUILLAJE DE NOVIA": {
    id: "mq-novias", grupo: "Maquillaje", orden: 20, nombre: "Maquillaje de novia",
    desc: "Para novias.", incluye: "Prueba de maquillaje previa",
  },
  "UNAS CONVENCIONAL MANOS": { id: "u-conv-manos", grupo: "Uñas", orden: 10, nombre: "Convencional · manos" },
  "UNAS CONVENCIONAL PIES": { id: "u-conv-pies", grupo: "Uñas", orden: 20, nombre: "Convencional · pies" },
  "UNAS SEMIPERMANENTE MANOS": { id: "u-semi-manos", grupo: "Uñas", orden: 30, nombre: "Semipermanente · manos" },
  "UNAS SEMIPERMANENTE PIES": { id: "u-semi-pies", grupo: "Uñas", orden: 40, nombre: "Semipermanente · pies" },
  "UNAS FORRADO MANOS": { id: "u-forr-manos", grupo: "Uñas", orden: 50, nombre: "Forrado · manos" },
  "UNAS FORRADO PIES": { id: "u-forr-pies", grupo: "Uñas", orden: 60, nombre: "Forrado · pies" },
  "UNAS PRESS ON MANOS": { id: "u-press-manos", grupo: "Uñas", orden: 70, nombre: "Press on · manos" },
};

/** Una aclaración que aplica a todo un grupo, no a un servicio suelto */
export const NOTA_GRUPO: Record<string, string> = {
  "Niños": "En todos los servicios de niños la definición es sencilla.",
};

/** El orden del menú. El Full va primero porque es el que la casa recomienda. */
export const ORDEN_GRUPOS = [
  "Servicio Full", "Mujeres", "Definición", "Tratamiento", "Color", "Transición",
  "Hombres", "Niños", "Peinados", "Maquillaje", "Uñas",
] as const;

/** Cómo se llama cada grupo en la pantalla, que no es como se llama por dentro */
export const ETIQUETA_GRUPO: Record<Lang, Record<string, string>> = {
  es: {
    "Servicio Full": "El completo", "Mujeres": "Corte mujer", "Definición": "Definición",
    "Tratamiento": "Tratamiento", "Color": "Color", "Transición": "Transición",
    "Hombres": "Hombres",
    "Niños": "Niños", "Peinados": "Peinados", "Maquillaje": "Maquillaje", "Uñas": "Uñas",
  },
  en: {
    "Servicio Full": "The full service", "Mujeres": "Women · haircut", "Definición": "Definition",
    "Tratamiento": "Treatment", "Color": "Color", "Transición": "Transition", "Hombres": "Men",
    "Niños": "Kids",
    "Peinados": "Hairstyling", "Maquillaje": "Makeup", "Uñas": "Nails",
  },
};
