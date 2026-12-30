/**
 * Compra web (`tic-venta/web/*` de tickets-backend) y mapa público de una sección. Lo que la
 * selección de ubicaciones reserva y el checkout, los estados y "mis compras" leen.
 */
import { SeccionConfigItem, UbicacionMapa } from '../components/mapa-butacas/mapa-butacas.model';

/** `POST tic-venta/web`: una sección, por cantidad o por butacas. */
export interface ReservaDto {
  uuid_funcion: string;
  uuid_seccion: string;
  /** Cantidad de entradas; en secciones numeradas, sin `uuids_ubicacion`, la API elige las butacas. */
  cantidad?: number;
  /** Secciones numeradas: uuids de `tic_ubicacion`. */
  uuids_ubicacion?: string[];
  /** Con la elección automática: acepta butacas separadas si no quedan juntas. */
  permitir_separadas?: boolean;
  /** Cupón que desbloquea una sección oculta; el checkout lo aplica como promoción. */
  codigo_cupon?: string | null;
  /** Token del aviso de lista de espera: permite reservar el cupo apartado aunque figure agotada. */
  token_lista_espera?: string | null;
}

/** Respuesta de la reserva: la venta recién creada (estado Creada; `vence` lo fija la API según el evento o el parámetro VENTA_RESERVA_MIN). */
export interface VentaReservada {
  uuid: string;
  id_estado: number;
  monto_final: number;
  /** ISO 8601 UTC. */
  fecha_vencimiento: string;
}

export interface CatalogoItem {
  id: number;
  nombre: string;
  descripcion: string;
}

/** Entrada de una compra (`tic_venta_ubicacion` con su sección y butaca). */
export interface VentaWebUbicacion {
  uuid: string;
  monto: number;
  monto_servicio: number;
  monto_variacion: number;
  monto_servicio_variacion: number;
  /** Suma de los cuatro montos, la calcula la API. */
  monto_total: number;
  nro_entrada: string | null;
  codigo_qr: string | null;
  descartada: boolean;
  acreditada: boolean;
  fecha_acreditacion: string | null;
  /**
   * numero_desde / numero_hasta: la sección vende bonos numerados y el comprador elige el número,
   * salvo con numero_automatico (lo asigna el sistema al confirmar la compra).
   */
  seccion: {
    uuid: string;
    nombre: string;
    tiene_ubicacion: boolean;
    numero_desde?: number | null;
    numero_hasta?: number | null;
    numero_automatico?: boolean;
  } | null;
  /** Número de bono elegido (secciones con rango). */
  numero_bono?: string | null;
  ubicacion: {
    uuid: string;
    fila: number;
    columna: number;
    numero: string | null;
    descripcion: string | null;
  } | null;
  /** "Platea" */
  seccionString: string;
  /** "Fila A, Butaca 12" o el número de butaca; vacío en secciones sin ubicación. */
  ubicacionString: string;
  /** Datos del asistente si la función los pide. */
  dato: Record<string, unknown> | null;
  /** TIC-76: la entrada se puede transferir ahora (titular, reglas del evento y sin pendiente). */
  transferible?: boolean;
  /** Por qué no se puede transferir (EVENTO_NO_PERMITE, FUNCION_PASADA, ...); null si se puede. */
  motivo_no_transferible?: string | null;
  /** Ya fue transferida a otra cuenta: la entrada no es más del comprador. */
  transferida?: boolean;
  titular?: { id_usuario: number; email: string; nombre: string } | null;
  /** "Transferida a x@y" o vacío. */
  titularString?: string;
  transferencia_pendiente?: {
    uuid: string;
    email: string;
    fecha_vence: string;
    fechaVenceString: string;
  } | null;
}

/** Intento de pago de la compra (`tic_venta_pago`), para "mis compras". */
export interface VentaWebPago {
  uuid: string;
  id_estado: number;
  monto: number;
  cuotas: number | null;
  ultimos_digitos: string | null;
  created_at: string;
  pasarela: CatalogoItem | null;
  estado: CatalogoItem | null;
}

export interface VentaWebComprador {
  nombre: string | null;
  apellido: string | null;
  documento: string | null;
  email: string | null;
  telefono: string | null;
  localidad: string | null;
}

/**
 * Compra del comprador logueado (`GET tic-venta/web/:uuid`, `GET tic-venta/web/activa`,
 * `GET tic-venta/web/mis-compras`): la ficha de `buscarFicha` del backend. Los campos de pago,
 * cuota y envío los completa el checkout; acá van como opcionales.
 */
export interface VentaWeb {
  uuid: string;
  id_estado: number;
  estado: CatalogoItem | null;
  tipo?: CatalogoItem | null;
  evento: { uuid: string; nombre: string; enlace: string | null } | null;
  funcion: {
    uuid: string;
    /** ISO 8601 UTC. */
    fecha_desde: string;
    lugar: { nombre: string } | null;
  } | null;
  cantidad_entradas: number;
  monto_subtotal: number;
  monto_promocion: number;
  monto_envio: number;
  monto_forma_pago: number;
  monto_final: number;
  codigo_retiro: string | null;
  fecha_retiro: string | null;
  reglamento_aceptado: boolean;
  /** ISO 8601 UTC; null cuando la compra ya no está en curso. */
  fecha_vencimiento: string | null;
  created_at: string;
  ubicaciones: VentaWebUbicacion[];
  comprador: VentaWebComprador | null;
  forma_envio?: { id: number; nombre: string; datos_adicionales: boolean } | null;
  promocion?: { id: number; nombre: string } | null;
  cupon?: { id: number; codigo: string } | null;
  cuota?: {
    cantidad: number;
    monto_subtotal: number;
    monto_variacion: number;
    monto_total: number;
    forma_pago: {
      id: number;
      nombre: string;
      id_tipo: number;
      id_pasarela: number | null;
      admite_cuotas: boolean;
    } | null;
  } | null;
  envio?: Record<string, unknown> | null;
  pagos: VentaWebPago[];
  adicionales?: unknown[];
  /** Cadenas que agrega la API para mostrar. */
  createdAtString: string;
  estadoString: string;
  eventoString: string;
  funcionString: string;
  lugarString: string;
  compradorString?: string;
  fechaVencimientoString?: string;
}

/** `GET publico/funcion/:uuidFuncion/seccion/:uuidSeccion/ubicaciones`. */
export interface MapaSeccionPublico {
  seccion: {
    uuid: string;
    nombre: string;
    tiene_ubicacion: boolean;
    filas: number;
    columnas: number;
    inicio_filas: number | null;
    cantidad: number;
    configs: SeccionConfigItem[];
  };
  ocupadas: number;
  ubicaciones: UbicacionMapa[];
}

/** Códigos de negocio de `POST tic-venta/web` (409). */
export const CODIGO_VENTA_EN_CURSO = 'VENTA_EN_CURSO';
export const CODIGO_UBICACION_OCUPADA = 'UBICACION_OCUPADA';
export const CODIGO_SIN_DISPONIBILIDAD = 'SIN_DISPONIBILIDAD';
/** Elección automática: hay lugar pero no todas juntas. */
export const CODIGO_SIN_BUTACAS_JUNTAS = 'SIN_BUTACAS_JUNTAS';
/** Límites y ventana de venta al reservar (400): el mensaje del backend trae los números. */
export const CODIGO_CANTIDAD_MINIMA = 'CANTIDAD_MINIMA';
export const CODIGO_CANTIDAD_MAXIMA = 'CANTIDAD_MAXIMA';
export const CODIGO_VENTA_NO_ABIERTA = 'VENTA_NO_ABIERTA';
export const CODIGO_VENTA_CERRADA = 'VENTA_CERRADA';
export const CODIGO_SECCION_OCULTA = 'SECCION_OCULTA';
