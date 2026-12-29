/**
 * Checkout y estados de la compra web: lo que devuelve `GET tic-venta/web/:uuid/opciones`, lo
 * que recibe `PATCH tic-venta/web/:uuid/completar` y la respuesta de `POST tic-venta/web/:uuid/pagar`.
 * La ficha de la venta (`VentaWeb`) vive en `compra.model.ts`.
 */

/** Plan de cuotas de una forma de pago, ya calculado sobre el monto a financiar de esta venta. */
export interface CuotaCheckout {
  id: number;
  cantidad: number;
  /** Recargo (positivo) o descuento (negativo) que aplica la cuota. */
  variacion: number;
  total: number;
  monto_cuota: number;
  /** Importe de cada cuota (igual a `monto_cuota`), para "3 cuotas de $X". */
  importe_cuota: number;
  /** Sin recargo: monto 0 o variación de descuento. */
  sin_interes: boolean;
  /** Recargo porcentual (0..100) si la cuota lo cobra así; null si no hay recargo o es fijo. */
  recargo_porcentaje: number | null;
}

export interface FormaPagoCheckout {
  id: number;
  nombre: string;
  sigla: string | null;
  /** Texto de la función si lo tiene, si no el de la forma de pago. */
  descripcion: string | null;
  id_tipo: number;
  id_pasarela: number | null;
  admite_cuotas: boolean;
  logoUrl: string | null;
  contado: { total: number };
  /** Vacío cuando la forma de pago no tiene cuotas cargadas. */
  cuotas: CuotaCheckout[];
}

export interface FormaEnvioCheckout {
  id: number;
  nombre: string;
  detalle: string | null;
  /** Pide los datos de entrega (`datos_envio`). */
  datos_adicionales: boolean;
  monto: number;
}

export interface PromocionCheckout {
  id: number;
  nombre: string;
  detalle: string | null;
  /** Texto listo para mostrar, armado por la API: "2x1 llevando 2 entradas". */
  texto: string;
  id_validacion: number;
  /** Sin validación: se puede preseleccionar sin pedir nada al comprador. */
  automatica: boolean;
  cantidad_base: number;
  cantidad_multiplo: number;
  cantidad_minima: number;
  es_porcentaje: boolean;
  monto: number;
}

/** `GET tic-venta/web/:uuid/opciones`. */
export interface OpcionesCheckout {
  venta: {
    uuid: string;
    id_estado: number;
    cantidad_entradas: number;
    monto_subtotal: number;
    monto_promocion: number;
    monto_envio: number;
    monto_forma_pago: number;
    monto_final: number;
    fecha_vencimiento: string | null;
    reglamento_aceptado: boolean;
  };
  funcion: {
    uuid: string;
    fecha_desde: string;
    cantidad_max: number | null;
    /** Pide nombre, documento, etc. de cada asistente. */
    carga_datos: boolean;
    /** Acepta un texto libre con pedidos adicionales. */
    adicionales: boolean;
    /** Obliga a aceptar el reglamento (`evento.tyc`) antes de pagar. */
    reglamento_acepta: boolean;
  };
  evento: { nombre: string; enlace: string | null; tyc: string | null; bases_url: string | null };
  campos_entrada: CampoEntrada[];
  formas_pago: FormaPagoCheckout[];
  formas_envio: FormaEnvioCheckout[];
  promociones: PromocionCheckout[];
  /** Promoción automática que ya se cumple con las entradas reservadas; el checkout la preselecciona. */
  promocion_sugerida: number | null;
}

export type CampoEntrada = 'nombre' | 'apellido' | 'documento' | 'email' | 'telefono';

export interface CompradorDto {
  nombre?: string | null;
  apellido?: string | null;
  documento?: string | null;
  email?: string | null;
  telefono?: string | null;
  localidad?: string | null;
}

export interface DatosEnvioDto {
  nombre?: string | null;
  apellido?: string | null;
  direccion?: string | null;
  codigo_postal?: string | null;
  localidad?: string | null;
  provincia?: string | null;
  telefono?: string | null;
  email?: string | null;
}

export interface DatoEntradaDto {
  uuid_venta_ubicacion: string;
  nombre?: string | null;
  apellido?: string | null;
  documento?: string | null;
  email?: string | null;
  telefono?: string | null;
  datos?: Record<string, unknown> | null;
}

/**
 * `PATCH tic-venta/web/:uuid/completar`. Reemplaza todo lo elegido hasta ahora, así que se manda
 * el estado completo del checkout en cada llamada.
 */
export interface CompletarVentaDto {
  id_forma_pago?: number;
  id_cuota?: number | null;
  id_forma_envio?: number | null;
  id_promocion?: number | null;
  codigo_cupon?: string | null;
  comprador?: CompradorDto | null;
  datos_envio?: DatosEnvioDto | null;
  datos_entradas?: DatoEntradaDto[] | null;
  adicionales?: Record<string, unknown> | null;
  reglamento_aceptado?: boolean;
}

export interface PagarVentaDto {
  id_forma_pago?: number;
  id_cuota?: number | null;
}

/** `POST tic-venta/web/:uuid/pagar` y `.../reintentar-pago`. */
export interface ResultadoPago {
  pago: { uuid: string; id_estado: number; monto: number } | null;
  venta: { uuid: string; id_estado: number; monto_final: number };
  /** URL de la pasarela a la que hay que mandar al comprador; null si no hay pasarela. */
  url_checkout: string | null;
}

/** Códigos de negocio que el checkout trata de forma particular. */
export const CODIGO_CUPON_INEXISTENTE = 'CUPON_INEXISTENTE';
export const CODIGO_CUPON_INVALIDO = 'CUPON_INVALIDO';
export const CODIGO_REGLAMENTO_NO_ACEPTADO = 'REGLAMENTO_NO_ACEPTADO';
export const CODIGO_COMPRADOR_INCOMPLETO = 'COMPRADOR_INCOMPLETO';
export const CODIGO_VENTA_NO_FINALIZADA = 'VENTA_NO_FINALIZADA';
export const CODIGO_REENVIO_RECIENTE = 'REENVIO_RECIENTE';

/** Números consecutivos libres, con los dos extremos incluidos. */
export type TramoLibre = [desde: number, hasta: number];

/** Números que el comprador puede elegir en una sección de bonos. */
export interface BonosLibres {
  numero_desde: number | null;
  numero_hasta: number | null;
  /** null si la sección no tiene el rango completo. */
  libres: TramoLibre[] | null;
}
