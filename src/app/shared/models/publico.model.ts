/**
 * Respuestas de `GET publico/*` (tickets-backend `src/tic_publico/`). La web identifica todo por
 * `uuid` o por el `enlace` del evento; nunca llegan ids internos.
 */

/** Función resumida (próxima o última), como la arma `funcionPublica` del backend. */
export interface FuncionResumen {
  uuid: string;
  /** ISO 8601 en UTC. */
  fecha_desde: string;
  /** `dd/MM/yyyy HH:mm` en hora argentina, ya formateado por la API. */
  fechaString: string;
  lugar: string | null;
}

/** Tarjeta de la home (`GET publico/eventos`). */
export interface EventoHome {
  uuid: string;
  nombre: string;
  nombre_corto: string | null;
  orden: number | null;
  enlace: string;
  /** Alguna función pide datos por entrada: la venta es de "bonos". */
  carga_datos: boolean;
  cantidad_funciones: number;
  proxima_funcion: FuncionResumen | null;
  imagenes: {
    home: string | null;
    slider: string | null;
    sliders: string[];
  };
}

/** Tarjeta de eventos finalizados (`GET publico/eventos-anteriores`). */
export interface EventoAnterior {
  uuid: string;
  nombre: string;
  nombre_corto: string | null;
  enlace: string;
  ultima_funcion: FuncionResumen | null;
  tipo_venta: 'BONO' | 'ENTRADA';
  imagen_home: string | null;
}

export interface StatsPublicas {
  entradas: number;
}

export interface LugarFuncion {
  nombre: string;
  direccion: string | null;
  localidad: string | null;
  lat: string | null;
  lng: string | null;
}

/**
 * Promoción abierta de una función (`GET publico/funcion/:uuid/promociones` y `funciones[].promociones`
 * de la ficha): sin validación, ofrecida en web. La web la anuncia y el checkout la aplica solo.
 */
export interface PromocionPublica {
  id: number;
  nombre: string;
  detalle: string | null;
  /** Texto listo para mostrar, armado por la API: "2x1 llevando 2 entradas". */
  texto: string;
  automatica: boolean;
  requiere_codigo_rn: boolean;
  cantidad_base: number;
  cantidad_multiplo: number;
  /** Desde cuántas entradas aplica. */
  cantidad_minima: number;
  es_porcentaje: boolean;
  monto: number;
}

/** Función de la ficha pública (activa y futura). */
export interface FuncionPublica extends Omit<FuncionResumen, 'lugar'> {
  fecha_hasta: string | null;
  tiene_plano: boolean;
  mostrar_mapa: boolean;
  adicionales: boolean;
  carga_datos: boolean;
  reglamento_acepta: boolean;
  /** Máximo de entradas por venta web; 0 = sin límite. */
  cantidad_max: number;
  lugar: LugarFuncion | null;
  /** Promociones abiertas que se aplican solas en el checkout. */
  promociones: PromocionPublica[];
}

/** Ficha pública (`GET publico/evento/:enlace`). */
export interface EventoPublico {
  uuid: string;
  nombre: string;
  nombre_corto: string | null;
  /** HTML del editor del admin; se muestra con `[innerHTML]` (Angular lo sanitiza). */
  descripcion: string | null;
  enlace: string;
  tyc: string | null;
  video_url: string | null;
  bases_url: string | null;
  /** facebook, twitter, instagram y los `enlaces_extra` (web, tiktok, ...). */
  redes: Record<string, string | null>;
  categoria: string | null;
  productor: string | null;
  /** Rutas relativas por tipo: encabezado, galeria, home, logo, slider, encabezado_mail. */
  imagenes: Record<string, string[]>;
  funciones: FuncionPublica[];
}

/** Sección de una función con precio web vigente (`GET publico/funcion/:uuid/secciones`). */
export interface SeccionPublica {
  uuid: string;
  nombre: string;
  descripcion: string | null;
  tiene_ubicacion: boolean;
  cantidad: number;
  disponibles: number;
  disponible: boolean;
  cantidad_max: number;
  precio: {
    uuid: string;
    es_porcentaje: boolean;
    monto: number;
    servicio: number;
    total: number;
  };
}
