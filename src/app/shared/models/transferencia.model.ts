/**
 * Transferencia de una entrada entre cuentas (TIC-76), como la devuelve `tic-transferencia/web/*`
 * (strings ya armados por la API, en hora de Argentina).
 */
export interface TransferenciaWeb {
  id: number;
  uuid: string;
  id_estado: number;
  estadoString: string;
  pendiente: boolean;
  email_destino: string;
  mensaje: string | null;
  fecha_vence: string;
  fechaVenceString: string;
  fecha_aceptacion: string | null;
  fechaAceptacionString: string;
  created_at: string;
  createdAtString: string;
  origen: { email: string; nombre: string };
  destino: { email: string; nombre: string } | null;
  entrada: {
    uuid: string;
    nro_entrada: string | null;
    seccion: string;
    ubicacion: string | null;
    acreditada: boolean;
  };
  venta: { uuid: string };
  funcion: { uuid: string; fecha_desde: string; fechaString: string };
  evento: { nombre: string; enlace: string };
  lugar: string | null;
}

/** `GET tic-transferencia/web/mis`. */
export interface MisTransferencias {
  enviadas: TransferenciaWeb[];
  recibidas: TransferenciaWeb[];
}

/** `GET tic-transferencia/web/:token` (público): lo mínimo para decidir si se acepta. */
export interface LandingTransferencia {
  uuid: string;
  id_estado: number;
  estadoString: string;
  /** Pendiente y dentro del plazo: se puede aceptar o rechazar. */
  vigente: boolean;
  fecha_vence: string;
  fechaVenceString: string;
  mensaje: string | null;
  /** Nombre (o email) de quien la envía. */
  origen: string;
  /** `c***@dominio.com`. */
  email_destino_oculto: string;
  evento: { nombre: string; enlace: string };
  funcion: { uuid: string; fecha_desde: string; fechaString: string };
  lugar: string | null;
  seccion: string;
  ubicacion: string | null;
}

/** `POST tic-transferencia/web/:token/aceptar`. */
export interface TransferenciaAceptada {
  uuid: string;
  uuid_entrada: string;
  uuid_venta: string;
  evento: { nombre: string; enlace: string };
}

/** `GET tic-venta/web/entradas-recibidas`: entrada que otra cuenta le transfirió al comprador. */
export interface EntradaRecibida {
  uuid: string;
  uuid_venta: string;
  nro_entrada: string | null;
  codigo_qr: string | null;
  acreditada: boolean;
  fecha_acreditacion: string | null;
  seccion: string;
  ubicacionString: string;
  evento: { nombre: string; enlace: string | null };
  funcion: { uuid: string; fecha_desde: string; fechaString: string };
  lugar: string;
  origen: { email: string; nombre: string };
  fecha_aceptacion: string | null;
  fechaAceptacionString: string;
  transferible: boolean;
  motivo_no_transferible: string | null;
}

export interface CrearTransferenciaDto {
  uuid_entrada: string;
  email: string;
  mensaje?: string | null;
}

/** `code` de los errores de negocio de la transferencia. */
export const CODIGO_TRANSFERENCIA_EMAIL_PROPIO = 'TRANSFERENCIA_EMAIL_PROPIO';
export const CODIGO_TRANSFERENCIA_PENDIENTE = 'TRANSFERENCIA_PENDIENTE';
export const CODIGO_TRANSFERENCIA_PROPIA = 'TRANSFERENCIA_PROPIA';
export const CODIGO_TRANSFERENCIA_NO_PENDIENTE = 'TRANSFERENCIA_NO_PENDIENTE';
export const CODIGO_TRANSFERENCIA_VENCIDA = 'TRANSFERENCIA_VENCIDA';
