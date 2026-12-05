/* =========================================================
   Tipos de dominio del autoagendamiento

   El catálogo es la fuente de todo: de él salen el precio, el tiempo, si hay
   que preguntar el diagnóstico y qué adicionales se ofrecen. Ver
   src/data/catalog.ts.
   ========================================================= */

export type Lang = "es" | "en";

/** Las densidades que el catálogo usa como escalones de precio */
export type Densidad = "Baja" | "Media" | "Alta" | "Extra alta";

/**
 * Plasticidad: `pa` = el rizo se forma fácil al definirlo · `pb` = le cuesta.
 *
 * Son dos servicios distintos en la agenda, no una preferencia: un COMPLETO
 * MEDIA P.A son 2h y P.B son 2h 30min, con precios distintos.
 */
export type Plasticidad = "pa" | "pb";

/** Una fila de la matriz: el mismo servicio a una densidad, por plasticidad */
export interface FilaMatriz {
  d: Densidad;
  /** Precio con plasticidad alta. "N/A" = esa combinación no se presta */
  pa: string;
  pb?: string;
  /** Duración con plasticidad alta */
  ta?: string;
  tb?: string;
  /**
   * El `servicio_id` de la agenda para cada celda, p. ej. `SV-21649`.
   *
   * Cada combinación densidad x plasticidad ES un servicio distinto en la
   * agenda, con su propio precio y su propia duración. Sin este id la cita no
   * se puede crear: el backend no sabe qué es "el Full de Alejandra".
   */
  idA?: string;
  idB?: string;
}

export interface Adicional {
  n: string;
  /** La familia del catálogo de la agenda, p. ej. `ASESORIA DE COLOR`. Es con
   *  lo que se sabe si la campaña cubre este adicional: ver `campanaCubre`. */
  familia?: string;
  p?: string;
  /** "+30 min", "No agrega tiempo" */
  t?: string;
  /** Su `servicio_id` en la agenda. Un adicional también es un servicio. */
  servicioId?: string;
  /** La categoría de la agenda. Decide el abono: ver `abono()`. */
  categoria?: string | null;
}

export interface Servicio {
  id: string;
  /** La familia del catálogo de la agenda, p. ej. `COMPLETO`. Es la llave que
   *  une lo que la agenda sabe (precios, tiempos, ids) con el texto que vive
   *  en el frontend (descripción, qué incluye, en qué grupo va). */
  familia?: string;
  /** El `servicio_id` de los que NO tienen matriz. Los que la tienen lo llevan
   *  por celda, porque cada combinación es un servicio distinto. */
  servicioId?: string;
  grupo: string;
  /** Orden dentro del grupo */
  orden: number;
  nombre: string;
  /** Rango del catálogo, p. ej. "$145.000 – $210.000" */
  precio?: string;
  /** Duración fija, para los servicios sin matriz */
  tiempo?: string;
  desc?: string;
  /** Lo que incluye, separado por comas */
  incluye?: string;
  nota?: string;
  /**
   * Si este servicio lleva corte y por lo tanto hay que preguntar con qué se
   * hace. Sale de `presentacion.ts`: la agenda no sabe qué contiene un
   * servicio, solo su nombre y su precio.
   */
  requiereCorte?: boolean;
  /**
   * Los escalones por densidad y plasticidad. Un servicio CON matriz pide
   * diagnóstico; uno sin ella tiene precio y tiempo fijos.
   */
  matriz?: FilaMatriz[];
  /**
   * La familia varía por densidad y por NADA más: no hay P.A ni P.B.
   *
   * Es el color. El precio sube con cuánto cabello hay, y qué tanto le cueste
   * al rizo formarse no cambia ni el valor ni el tiempo. Sin esta marca no se
   * distingue del otro caso en que la columna P.B viene vacía —"definición
   * sencilla no se presta para plasticidades bajas"—, que sí tiene el eje y
   * por eso sí hay que preguntarlo y mostrar la opción cerrada.
   */
  sinPlasticidad?: boolean;
  /** La categoría de la agenda ("Colorimetria", "Completo"…). No se muestra:
   *  decide cuánto se abona para apartar el cupo. Ver `abono()`. */
  categoria?: string | null;
  adicionales?: Adicional[];
}

/** La campaña de reactivación vigente. La manda `GET /config`: el porcentaje
 *  y las fechas son las mismas que aplica el backend al cobrar, y los textos
 *  viven allá para que no queden dos versiones diciendo cosas distintas. */
export interface Campana {
  campana: string;
  /**
   * Qué clase de beneficio es: `"descuento"` rebaja el precio, `"obsequio"`
   * es un regalo que se entrega en el salón y no toca ninguna cifra.
   *
   * Opcional porque la web y la agenda se despliegan por separado: en los
   * minutos entre un despliegue y el otro el campo no viene. Ausente se lee
   * como `"descuento"`, que es lo que hacían todas las campañas antes de que
   * el campo existiera.
   *
   * Que una web vieja lea un obsequio como descuento no le cuesta nada a
   * nadie: el backend exige `porcentaje: 0` en los obsequios, así que la
   * rebaja que esa web calcularía es de cero pesos. Ver `de_documento` en
   * `promocion.py`.
   */
  tipo?: string;
  porcentaje: number;
  /** YYYY-MM-DD, los dos inclusive */
  desde: string;
  hasta: string;
  /**
   * Las familias a las que aplica el descuento. VACÍA quiere decir "a todas".
   *
   * Es la misma llave con la que `construirCatalogo` arma el menú, y no una
   * lista de `servicio_id`: el id cambia por densidad, plasticidad y sede.
   *
   * Vacía y ausente caen al mismo lado —descuento a todo— porque "ausente" es
   * la ventana entre el despliegue de la agenda y el de la web, y en esa
   * ventana lo que corría era una campaña que aplicaba a todo.
   */
  familias?: string[];
  titulo: string;
  detalle: string;
  aviso: string;
}

/**
 * Una sede, como la nombra el mundo de afuera.
 *
 * `slug` es lo que va en la URL —`citas.rizosfelices.co/cali-norte`— y lo
 * único que el backend acepta para identificarla. El `sede_id` interno
 * (`SD-22094`) no sale en ninguna respuesta: lo que el navegador no tiene
 * tampoco lo puede mandar de vuelta.
 *
 * `ciudad` puede ser null. Hay sedes sin ese dato cargado y la línea se pinta
 * sin el separador en vez de dejarlo colgando.
 */
export interface SedePublica {
  slug: string;
  nombre: string;
  ciudad: string | null;
}

/**
 * Dónde transfiere la clienta el abono de ESTA sede.
 *
 * `null` no es "vacío", es "esta forma de pago no se ofrece": la fila
 * desaparece de la pantalla del abono. Hasta el 2026-11-19 esto estaba
 * quemado en `catalog.ts` con la cuenta de Suramericana, que con ocho sedes
 * era mostrarle a la clienta de Cali dónde consignarle a Medellín.
 */
export interface PagosSede {
  cuenta: string | null;
  /** El banco de `cuenta`. Nullable: sin él la fila no promete ninguno. */
  banco: string | null;
  /**
   * "ahorros" o "corriente", o null.
   *
   * Lo decía esta pantalla a mano —"Cuenta de ahorros" para todas—, y es un
   * dato de la sede como el banco. Null no miente: no promete ningún tipo.
   *
   * Opcional por la misma razón que `profesionalesMaquina`: la web y la
   * agenda se despliegan por separado, así que hay unos minutos en los que el
   * backend todavía no manda el campo. Ahí no se pinta ningún tipo, que es lo
   * correcto: mejor callar que repetir "ahorros" para todas, que es
   * exactamente el error que esto viene a arreglar.
   */
  tipo_cuenta?: string | null;
  /** A nombre de quién está la cuenta, para que la clienta lo compruebe. */
  titular: string | null;
  llave: string | null;
  link: string | null;
}

export interface ConfigAgenda {
  sede: SedePublica & { direccion: string | null; telefono: string | null };
  abono: { porDefecto: number; porCategoria: Record<string, number> };
  pagos: PagosSede;
  /** A dónde manda el comprobante, solo dígitos con indicativo. De la sede. */
  whatsapp: string;
  promocion: Campana;
  /**
   * Los `profesionalId` que cortan con máquina EN ESTA SEDE. Vacío = acá no
   * se pregunta.
   *
   * Opcional porque la web y la agenda se despliegan por separado: entre uno
   * y otro despliegue hay unos minutos en los que el backend todavía no manda
   * el campo. Ahí se cae a `VITE_PROFESIONALES_MAQUINA`, que es lo que había
   * antes. Ver `maquinaDeEstaSede`.
   */
  profesionalesMaquina?: string[];
}

/** Precio y tiempo ya resueltos para un diagnóstico concreto */
export interface Resuelto {
  precio: string;
  /** Precio numérico exacto; null si solo hay rango */
  n: number | null;
  mins: number | null;
  /** true = salió de la matriz con el diagnóstico, no del rango */
  exacto: boolean;
  /** El id que va a la agenda. null mientras falte el diagnóstico. */
  servicioId?: string | null;
}

/** El total del bloque: servicio principal + adicionales */
export interface Total extends Resuelto {
  tiempo: string;
  /** Los nombres que componen el bloque, para "Full + Ozonoterapia" */
  labels: string[];
  /** Los `servicio_id` del bloque entero —principal y adicionales— en el
   *  orden en que se cobran. Es lo que viaja a `POST /cita`. */
  servicioIds: string[];
}

/* ---------- La reserva en curso ---------- */

export type Modo = "cliente" | "nueva";

/**
 * Con qué se hace el corte.
 *
 * No es un gusto: es quién puede atenderla. Solo parte del plantel usa
 * máquina, así que la respuesta recorta la lista de estilistas y, con ella,
 * los horarios. Por eso se pregunta ANTES de la fecha y no después.
 */
export type TipoCorte = "tijera" | "maquina";

export interface Reserva {
  modo: Modo | null;
  /** Si a quien se identificó le toca el beneficio de la campaña. Sale del
   *  historial y lo decide el backend; acá solo se guarda para pintar. */
  promocion: boolean;
  /** Por dónde se identificó */
  via: "tel" | "mail";
  /** Indicativo con "+", p. ej. "+57" */
  pais: string;
  tel: string;
  correo: string;
  nombre: string;
  svc: string | null;
  dens: Densidad | null;
  plast: Plasticidad | null;
  /** Con qué se hace el corte. null en los servicios que no lo incluyen. */
  corte: TipoCorte | null;
  /** Nombres de los adicionales elegidos, como vienen del catálogo */
  extras: string[];
  /** El nombre, para mostrar. null = la asigna el salón. */
  estilista: string | null;
  /** Su `profesional_id` en la agenda. Es lo que viaja al backend; el nombre
   *  es cosmético y puede repetirse entre dos personas. */
  estilistaId: string | null;
  /**
   * El cupo apartado mientras la clienta paga, y cuándo vence.
   *
   * `POST /cita` lo exige. Se guarda en la reserva y no en el estado de una
   * pantalla porque sobrevive a ir y volver entre el resumen y el abono.
   */
  retencionId: string | null;
  retencionExpira: string | null;
  /** YYYY-MM-DD */
  fecha: string | null;
  /** "10:30 am" */
  hora: string | null;
  /** true = viene de repetir un servicio del historial */
  repite: boolean;
  comprobante: { nombre: string; url: string } | null;
}

/* ---------- La clienta que vuelve ---------- */

export interface ServicioPasado {
  /** id del catálogo */
  svc: string;
  /** Ya formateada: "12 de agosto de 2026" */
  fecha: string;
  extras: string[];
  /**
   * Cuando la agenda sabe QUE se hizo algo pero no CUAL.
   *
   * "Servicio de uñas" del catálogo viejo no dice si fue convencional,
   * semipermanente o forrado. En vez de callarlo se muestra la tarjeta con el
   * nombre viejo y se le deja escoger del grupo. `svc` va vacío: no hay un
   * servicio al que repetir.
   */
  grupo?: string;
  /** El nombre viejo, para la tarjeta. Solo con `grupo`. */
  nombre?: string;
  /**
   * Quién le hizo ESTE servicio la última vez.
   *
   * Va por bloque y no solo arriba en el perfil porque una clienta no tiene
   * UNA estilista: tiene la del color, la del corte y la de las uñas. El
   * perfil muestra una sola —la del bloque más frecuente— y eso dejaba a la
   * clienta preguntándole al agente quién le había hecho el otro servicio.
   *
   * Puede venir vacío: ver `profesionalNombre` en la respuesta del backend.
   */
  estilista?: string | null;
  /** Su `profesional_id`. Es lo único que el backend mira al apartar cupo. */
  estilistaId?: string | null;
}

export interface Historial {
  nombre: string;
  /** Puede venir vacío: la agenda no siempre sabe quién la atendió. */
  estilista: string;
  /**
   * El `profesional_id` de esa persona. Es lo ÚNICO que el backend mira al
   * apartar el cupo: el nombre es cosmético.
   *
   * Va junto al nombre y no aparte porque los dos tienen que salir del mismo
   * bloque. Mientras este campo no existió, la web mostraba "Tu estilista:
   * Sergio", mandaba la retención sin `profesionalId` y el servidor repartía
   * por carga: la cita quedaba con otra persona y a horas que tampoco eran
   * las de Sergio. Si es `null`, no hay preferencia que mostrar.
   */
  estilistaId: string | null;
  /** Ya formateada, o "" si no hay. Sale de `ultimaVisita` de la agenda. */
  ultimaVisita: string;
  dens: Densidad | null;
  plast: Plasticidad | null;
  correo: string;
  servicios: ServicioPasado[];
  /** Si a este teléfono le toca el beneficio de la campaña. Lo decide el
   *  backend sobre TODAS las fichas que comparten el número, no solo sobre
   *  la que ganó el desempate: hay invitadas que comparten su celular con
   *  una hija o una madre que gana. */
  promocion: boolean;
}
