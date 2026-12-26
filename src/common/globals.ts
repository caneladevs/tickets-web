/**
 * Constantes públicas de la web. Copiadas de la web vieja (ticketera-web/src/app/shared/globals.ts
 * y globals.js de la API) para no romper la semántica durante la migración.
 *
 * TODO F2: los ids definitivos salen de `configuracion` (migración dat_crt_) y deben coincidir con
 * `constants.ts` del backend. Hasta entonces estos valores son provisorios.
 */
export const ESTADO_UBICACION = {
  LIBRE: 1,
  OCUPADA: 2,
  SELECCIONADA: 3,
  RESERVADA: 5,
  BLOQUEADA: 6,
} as const;

export const TIPO_UBICACION = {
  VACIO: 0,
  NORMAL: 1,
  DISCAPACITADO: 2,
  BLOQUEADA: 3,
} as const;

export const ESTADO_VENTA = {
  CREADA: 1,
  PROCESO_PAGO: 2,
  PENDIENTE_PAGO: 3,
  FINALIZADA: 4,
  PAGO_RECHAZADO: 5,
  PENDIENTE_PAGO_GATEWAY: 7,
  CANCELADA_SISTEMA: 8,
  CANCELADA_USUARIO: 9,
} as const;

/** Tiempo máximo para completar una compra una vez reservadas las ubicaciones. */
export const TIEMPO_LIMITE_VENTA_MS = 1000 * 60 * 20;
