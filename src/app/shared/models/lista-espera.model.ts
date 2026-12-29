/**
 * Anotación en la lista de espera de una sección general agotada, como la devuelve
 * `tic-lista-espera/web/*` (strings ya armados por la API, en hora de Argentina).
 */
export interface ListaEsperaWeb {
  id: number;
  uuid: string;
  id_estado: number;
  cantidad: number;
  created_at: string;
  fecha_aviso: string | null;
  fecha_vence_aviso: string | null;
  token: string | null;
  /** Lugar en la cola; null si ya fue avisado, compró, venció o se dio de baja. */
  posicion: number | null;
  estadoString: string;
  eventoString: string;
  funcionString: string;
  seccionString: string;
  createdAtString: string;
  fechaVenceAvisoString: string;
  funcion: {
    uuid: string;
    fecha_desde: string;
    fechaString: string;
    evento: { uuid?: string; nombre: string; enlace: string } | null;
  } | null;
  seccion: { uuid: string; nombre: string } | null;
  venta: { uuid: string } | null;
}

/** `GET tic-lista-espera/web/token/:token`: la anotación más el estado del aviso. */
export interface AvisoListaEspera extends ListaEsperaWeb {
  /** Avisado y dentro del plazo: se puede comprar con el token. */
  vigente: boolean;
  /** Si ya reservó con este aviso y la compra sigue viva, se sigue en su checkout. */
  venta_uuid: string | null;
  compro: boolean;
}

export interface AnotarListaEsperaDto {
  uuid_funcion: string;
  uuid_seccion: string;
  cantidad: number;
}

/** `code` de los errores de negocio de la lista de espera. */
export const CODIGO_SECCION_CON_CUPO = 'SECCION_CON_CUPO';
export const CODIGO_LISTA_ESPERA_YA_ANOTADO = 'LISTA_ESPERA_YA_ANOTADO';
export const CODIGO_LISTA_ESPERA_COMPLETA = 'LISTA_ESPERA_COMPLETA';
export const CODIGO_LISTA_ESPERA_TOKEN_INVALIDO = 'LISTA_ESPERA_TOKEN_INVALIDO';
