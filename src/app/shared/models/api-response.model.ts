/**
 * Envelope único de tickets-backend (`ResponseInterceptor`) tal como viaja: sin `status`. Éxito o error
 * se leen del código HTTP; los errores de negocio traen además el código en `records`. Los 401/403
 * de los guards llevan el cuerpo por defecto de Nest (sin `records`).
 */
export interface EnvelopeApi<T = any> {
  message: string;
  records: T;
  code?: string;
  datos?: any;
}

/**
 * Lo que entrega `ServerService`: el envelope más `status`, que se calcula del código HTTP (2xx es
 * `'success'`; un error con envelope es `'error'`). La API no lo manda.
 */
export interface ApiResponse<T = any> extends EnvelopeApi<T> {
  status: 'success' | 'error';
}

/** Respuesta de los listados lazy (`GET /api/<kebab>?skip&take&...`). */
export interface ListadoLazy<T = any> {
  rows: T[];
  totalRecords: number;
}

/** Opción de select tal como la devuelve el backend (`get-data-form`, `unique-values`, `por-tipo`). */
export interface OpcionSelect<V = any> {
  label: string;
  value: V;
  [extra: string]: any;
}
