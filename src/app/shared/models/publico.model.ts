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
  /** Mejor anuncio de cuotas entre sus funciones ("Hasta 3 cuotas sin interés con Nave"); null sin cuotas. */
  cuotas_texto?: string | null;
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

/** Cuota que una forma de pago ofrece en la web, resumida para anunciarla antes de comprar. */
export interface CuotaOfrecida {
  cantidad: number;
  /** Sin recargo (monto 0 o variación de descuento). */
  sin_interes: boolean;
  /** Recargo porcentual (0..100); null si no hay recargo o es un importe fijo. */
  recargo_porcentaje: number | null;
  /** Recargo fijo en pesos; null si no hay recargo o es porcentual. */
  recargo_monto: number | null;
}

export interface CuotasPorFormaPago {
  id_forma_pago: number;
  nombre: string;
  cuotas: CuotaOfrecida[];
}

/** Cuotas que ofrecen las formas de pago web de una función (`funciones[].cuotas` de la ficha). */
export interface CuotasOfrecidas {
  maximo_sin_interes: number | null;
  maximo_con_recargo: number | null;
  /** Solo formas de pago con alguna cuota mayor a 1. */
  por_forma_pago: CuotasPorFormaPago[];
  /** "Hasta 3 cuotas sin interés con Nave" / "Hasta 12 cuotas con Mercado Pago (con interés)" / null. */
  texto: string | null;
}

/** Función de la ficha pública (activa y futura). */
export interface FuncionPublica extends Omit<FuncionResumen, 'lugar'> {
  fecha_hasta: string | null;
  tiene_plano: boolean;
  mostrar_mapa: boolean;
  adicionales: boolean;
  carga_datos: boolean;
  reglamento_acepta: boolean;
  /** Máximo de entradas por usuario en la función (web); 0 = sin límite. */
  cantidad_max: number;
  /** Límites por compra de la función; null = sin límite. */
  cantidad_min_compra?: number | null;
  cantidad_max_compra?: number | null;
  /** 'cerrada' cuando pasó el cierre de la venta web de la función. */
  estado_venta?: EstadoVentaSeccion;
  /** Secciones del plano (sin las ocultas) con su estado de venta, para anunciar "Próximamente" o "Venta cerrada". */
  secciones?: SeccionEstadoPublica[];
  lugar: LugarFuncion | null;
  /** Promociones abiertas que se aplican solas en el checkout. */
  promociones: PromocionPublica[];
  /** Cuotas de las formas de pago web, con su texto para anunciar. */
  cuotas?: CuotasOfrecidas;
}

export type EstadoVentaSeccion = 'disponible' | 'proximamente' | 'cerrada';

/** Sección de una función en la ficha del evento: estado de venta y límites, sin precio ni cupo. */
export interface SeccionEstadoPublica {
  uuid: string;
  nombre: string;
  tiene_ubicacion: boolean;
  cantidad_min: number | null;
  cantidad_max: number | null;
  estado_venta: EstadoVentaSeccion;
  venta_desde: string | null;
  venta_hasta: string | null;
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
  /** Evento en estado Finalizado: se muestra en solo lectura, sin funciones ni compra. */
  finalizado?: boolean;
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
  /** Bonos numerados: rango y si el número lo asigna el sistema al confirmar. */
  numero_desde?: number | null;
  numero_hasta?: number | null;
  numero_automatico?: boolean;
  disponibles: number;
  /** Hay cupo y la venta web de la sección está abierta. */
  disponible: boolean;
  /** Límites efectivos por compra (función + sección); null = sin límite. */
  cantidad_min?: number | null;
  cantidad_max: number | null;
  estado_venta?: EstadoVentaSeccion;
  venta_desde?: string | null;
  venta_hasta?: string | null;
  precio: {
    uuid: string;
    es_porcentaje: boolean;
    monto: number;
    servicio: number;
    total: number;
  };
}
