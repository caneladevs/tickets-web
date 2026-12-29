/**
 * Constantes públicas de la web. Espejo de `tickets-backend/src/common/constants.ts` (bloque de
 * catálogos de tickets, ids fijados por las migraciones `dat_crt_configuracion_*`). Si cambia
 * uno, cambia en los dos lados.
 */

/** ESTADO_VENTA de la ticketera vieja (1,2,3,7,4,5,8,9), remapeado en el ETL. */
export const VENTA_ESTADOS = {
  CREADA: 1200,
  PROCESO_PAGO: 1201,
  PENDIENTE_PAGO: 1202,
  PENDIENTE_PAGO_GATEWAY: 1203,
  FINALIZADA: 1204,
  PAGO_RECHAZADO: 1205,
  CANCELADA_SISTEMA: 1206,
  CANCELADA_USUARIO: 1207,
} as const;
/** Estados en los que la venta ocupa sus entradas (bloquean a otras ventas y descuentan cupo). */
export const VENTA_ESTADOS_OCUPAN: number[] = [
  VENTA_ESTADOS.CREADA,
  VENTA_ESTADOS.PROCESO_PAGO,
  VENTA_ESTADOS.PENDIENTE_PAGO,
  VENTA_ESTADOS.PENDIENTE_PAGO_GATEWAY,
  VENTA_ESTADOS.FINALIZADA,
];
/** ESTADO_UBICACION de la ticketera vieja (1,2,3,5,6), remapeado en el ETL. */
export const UBICACION_ESTADOS = {
  LIBRE: 1220,
  OCUPADA: 1221,
  SELECCIONADA: 1222,
  RESERVADA: 1223,
  BLOQUEADA: 1224,
} as const;
/** TIPO_BOLETERIA 1 y TIPO_WEB 2 de la ticketera vieja. */
export const VENTA_TIPOS = { BOLETERIA: 1230, WEB: 1231 } as const;
/** Decidir queda solo para leer el histórico (D5): no se implementa como pasarela. */
export const PASARELAS = {
  MERCADOPAGO: 1240,
  PAGOTIC: 1241,
  BPN: 1242,
  NAVE: 1243,
  DECIDIR: 1244,
  /** Pago registrado a mano por un operador (transferencia, pago en boletería de una venta web). */
  MANUAL: 1245,
} as const;
/*
 * Los catálogos de abajo van en bloques de 20 desde 1260, en el orden de su CTIPO. Fijados por
 * 1800200000000-dat_crt_configuracion_catalogos_tickets; el mapa de ids viejos está ahí.
 */
/** ven_tipo_lugar 1..5. */
export const LUGAR_TIPOS = {
  AIRE_LIBRE: 1260,
  TEATRO: 1261,
  SALON_EVENTOS: 1262,
  AUTODROMO: 1263,
  VIRTUAL: 1264,
} as const;
/** ev_categoria 1..6 (el icono por URL externa no se migra). */
export const EVENTO_CATEGORIAS = {
  GASTRONOMIA: 1280,
  CONFERENCIAS: 1281,
  DEPORTES: 1282,
  TEATRO: 1283,
  ONLINE: 1284,
  FIESTA_POPULAR: 1285,
} as const;
/** ev_evento.tipo 1 interno, 2 externo. */
export const EVENTO_TIPOS = { INTERNO: 1300, EXTERNO: 1301 } as const;
/** ESTADO_ACTIVO..ESTADO_FINALIZADO (1..4) de globals.js, para eventos. */
export const EVENTO_ESTADOS = {
  ACTIVO: 1320,
  SUSPENDIDO: 1321,
  PENDIENTE: 1322,
  FINALIZADO: 1323,
} as const;
/** Los mismos 1..4 de globals.js, para funciones. */
export const FUNCION_ESTADOS = {
  ACTIVA: 1340,
  SUSPENDIDA: 1341,
  PENDIENTE: 1342,
  FINALIZADA: 1343,
} as const;
/** ven_seccion.estado: 0 activa (único valor en producción). */
export const SECCION_ESTADOS = { ACTIVA: 1360, INACTIVA: 1361 } as const;
/** ven_seccion_config.tipo (solo 1 en producción). */
export const SECCION_CONFIG_TIPOS = {
  ALIAS_FILA: 1380,
  ALIAS_COLUMNA: 1381,
  NUMERACION_POR_FILA: 1382,
  NUMERACION_POR_COLUMNA: 1383,
} as const;
/** ven_ubicacion.tipo_butaca 1..3. */
export const BUTACA_TIPOS = {
  NORMAL: 1400,
  DISCAPACITADO: 1401,
  BLOQUEADA: 1402,
} as const;
/** VARIACION 1 descuento, 2 recargo. */
export const VARIACIONES = { DESCUENTO: 1420, RECARGO: 1421 } as const;
/** VARIACION_MODO 1 todo, 2 monto, 3 sc (servicio). */
export const VARIACION_MODOS = { TODO: 1440, MONTO: 1441, SERVICIO: 1442 } as const;
/** fp_promocion.validacion 0 sin validación, 1 tarjeta Club RN, 2 cupón. */
export const PROMOCION_VALIDACIONES = {
  SIN_VALIDACION: 1460,
  TARJETA_CLUB: 1461,
  CUPON: 1462,
} as const;
/** TIPO_FORMA_PAGO 1..3; los tipos viejos 5..8 (pasarelas) pasan a PASARELA + id_pasarela. */
export const FORMA_PAGO_TIPOS = {
  EFECTIVO: 1480,
  CREDITO: 1481,
  DEBITO: 1482,
  PASARELA: 1483,
} as const;
/** Estados normalizados de un intento de pago (venta_mp_payment.status de las cuatro pasarelas). */
export const PAGO_ESTADOS = {
  PENDIENTE: 1500,
  EN_PROCESO: 1501,
  APROBADO: 1502,
  RECHAZADO: 1503,
  CANCELADO: 1504,
  DEVUELTO: 1505,
  VENCIDO: 1506,
} as const;
/** ev_funcion_forma_pago.origen 1 boletería, 2 web. */
export const ORIGENES = { BOLETERIA: 1520, WEB: 1521 } as const;
/** ev_precio.tipo 1 boletería, 2 web. */
export const PRECIO_TIPOS = { BOLETERIA: 1540, WEB: 1541 } as const;
export const CUPON_ESTADOS = { DISPONIBLE: 1560, AGOTADO: 1561, VENCIDO: 1562 } as const;
export const ENVIO_ESTADOS = { PENDIENTE: 1580, ENVIADO: 1581, RETIRADO: 1582 } as const;
/** Lista de espera de secciones generales agotadas (tic_lista_espera). */
export const LISTA_ESPERA_ESTADOS = {
  EN_ESPERA: 1730,
  AVISADO: 1731,
  COMPRO: 1732,
  VENCIDO: 1733,
  BAJA: 1734,
} as const;

/** Estados de una transferencia de entrada entre cuentas (TIC-76; configuracion tipo 89). */
export const TRANSFERENCIA_ESTADOS = {
  PENDIENTE: 1740,
  ACEPTADA: 1741,
  RECHAZADA: 1742,
  CANCELADA: 1743,
  VENCIDA: 1744,
} as const;
