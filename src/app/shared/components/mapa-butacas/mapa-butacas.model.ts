// espejo de tickets-frontend (shared/components/mapa-butacas): mantener iguales a mano.
import { BUTACA_TIPOS, SECCION_CONFIG_TIPOS, UBICACION_ESTADOS } from '../../../../common/globals';

/**
 * Butaca tal como la devuelve la API (`GET tic-ubicacion/seccion/:uuid` y
 * `.../funcion/:uuid`). `fila` y `columna` son los números reales de la grilla (columna desde 1,
 * fila desde `inicio_filas` o 1). `id_estado_funcion` solo viene en la consulta por función y
 * manda sobre `id_estado` al pintar.
 */
export interface UbicacionMapa {
  id?: number;
  uuid?: string | null;
  id_seccion?: number;
  fila: number;
  columna: number;
  numero?: string | null;
  descripcion?: string | null;
  /** BUTACA_TIPOS (CTIPO 67): NORMAL, DISCAPACITADO, BLOQUEADA. */
  id_tipo_butaca: number;
  /** UBICACION_ESTADOS (CTIPO 68): LIBRE o BLOQUEADA como estado propio. */
  id_estado: number;
  /** Estado en una función (OCUPADA si tiene venta); lo agrega `findByFuncion`. */
  id_estado_funcion?: number | null;
}

/** Alias de una fila o columna (`GET tic-seccion/:uuid/config`). */
export interface SeccionConfigItem {
  id_tipo: number;
  referencia: number;
  alias?: string | null;
}

/** Lo que el mapa necesita de la sección (`records.seccion` de la API más sus configs). */
export interface SeccionMapa {
  uuid?: string;
  nombre?: string;
  filas: number;
  columnas: number;
  /** Número de la primera fila; 0 o ausente = 1. */
  inicio_filas?: number | null;
  configs?: SeccionConfigItem[] | null;
}

export type ModoMapa = 'configuracion' | 'seleccion' | 'lectura';

/** Celda de la grilla: `ubicacion` null es un pasillo (tipo vacío). */
export interface CeldaMapa {
  fila: number;
  columna: number;
  ubicacion: UbicacionMapa | null;
}

/** Cambio de tipo pedido en modo configuración; `id_tipo_butaca` null = la celda pasa a vacía. */
export interface CambioTipo {
  fila: number;
  columna: number;
  uuid: string | null;
  id_tipo_butaca: number | null;
}

export interface CambioEstado {
  fila: number;
  columna: number;
  uuid: string | null;
  id_estado: number;
}

export interface CambioNumero {
  fila: number;
  columna: number;
  uuid: string | null;
  numero: string;
}

export interface CambioAlias {
  id_tipo: number;
  referencia: number;
  alias: string;
}

/** Colores del admin y la boletería (la web usa otro verde para LIBRE). */
export const COLORES_UBICACION: Record<number, string> = {
  [UBICACION_ESTADOS.LIBRE]: '#687d8e',
  [UBICACION_ESTADOS.OCUPADA]: '#ce5148',
  [UBICACION_ESTADOS.SELECCIONADA]: '#34bf8f',
  [UBICACION_ESTADOS.RESERVADA]: '#e1a9e1',
  [UBICACION_ESTADOS.BLOQUEADA]: '#21a9e1',
};

export const NOMBRES_ESTADO: Record<number, string> = {
  [UBICACION_ESTADOS.LIBRE]: 'libre',
  [UBICACION_ESTADOS.OCUPADA]: 'ocupada',
  [UBICACION_ESTADOS.SELECCIONADA]: 'seleccionada',
  [UBICACION_ESTADOS.RESERVADA]: 'reservada',
  [UBICACION_ESTADOS.BLOQUEADA]: 'bloqueada',
};

export const NOMBRES_TIPO: Record<number, string> = {
  [BUTACA_TIPOS.NORMAL]: 'común',
  [BUTACA_TIPOS.DISCAPACITADO]: 'discapacitado',
  [BUTACA_TIPOS.BLOQUEADA]: 'bloqueada',
};

/** Color con el que se pinta una butaca: el tipo bloqueada siempre va de azul, el resto por estado. */
export function colorButaca(idTipo: number, idEstado: number): string {
  if (idTipo === BUTACA_TIPOS.BLOQUEADA) return COLORES_UBICACION[UBICACION_ESTADOS.BLOQUEADA];
  return COLORES_UBICACION[idEstado] ?? '#000000';
}

/** Estado efectivo de una butaca: el de la función si vino, si no el propio. */
export function estadoEfectivo(u: UbicacionMapa): number {
  return u.id_estado_funcion ?? u.id_estado;
}

/** Se puede elegir: libre y de un tipo vendible. */
export function esDisponible(u: UbicacionMapa | null): u is UbicacionMapa {
  return (
    !!u &&
    estadoEfectivo(u) === UBICACION_ESTADOS.LIBRE &&
    u.id_tipo_butaca !== BUTACA_TIPOS.BLOQUEADA
  );
}

export function primeraFila(seccion: Pick<SeccionMapa, 'inicio_filas'>): number {
  return seccion.inicio_filas && seccion.inicio_filas > 0 ? seccion.inicio_filas : 1;
}

/**
 * Grilla de `filas × columnas` con la ubicación que corresponde a cada celda (o null). Una
 * ubicación fuera de la grilla se ignora: pasa cuando se achica la sección antes de regenerar.
 */
export function armarGrilla(seccion: SeccionMapa, ubicaciones: UbicacionMapa[]): CeldaMapa[][] {
  const inicio = primeraFila(seccion);
  const porCelda = new Map<string, UbicacionMapa>();
  for (const u of ubicaciones) porCelda.set(`${u.fila}:${u.columna}`, u);
  const celdas: CeldaMapa[][] = [];
  if (seccion.columnas < 1) return celdas;
  for (let f = 0; f < seccion.filas; f++) {
    const fila = inicio + f;
    const filaCeldas: CeldaMapa[] = [];
    for (let columna = 1; columna <= seccion.columnas; columna++) {
      filaCeldas.push({ fila, columna, ubicacion: porCelda.get(`${fila}:${columna}`) ?? null });
    }
    celdas.push(filaCeldas);
  }
  return celdas;
}

/** Alias de filas y columnas indexados por su número. */
export function indicesAlias(configs: SeccionConfigItem[] | null | undefined) {
  const filas = new Map<number, string>();
  const columnas = new Map<number, string>();
  for (const c of configs ?? []) {
    const alias = (c.alias ?? '').trim();
    if (!alias) continue;
    if (c.id_tipo === SECCION_CONFIG_TIPOS.ALIAS_FILA) filas.set(c.referencia, alias);
    if (c.id_tipo === SECCION_CONFIG_TIPOS.ALIAS_COLUMNA) columnas.set(c.referencia, alias);
  }
  return { filas, columnas };
}

/** Texto accesible de una celda: "Fila A, butaca 12, libre". */
export function etiquetaCelda(
  celda: CeldaMapa,
  aliasFila: string | undefined,
  estado: number | null,
): string {
  const fila = `Fila ${aliasFila ?? celda.fila}`;
  if (!celda.ubicacion) return `${fila}, columna ${celda.columna}, vacío`;
  const numero = celda.ubicacion.numero || String(celda.columna);
  const tipo = NOMBRES_TIPO[celda.ubicacion.id_tipo_butaca] ?? '';
  const partes = [fila, `butaca ${numero}`];
  if (tipo && tipo !== 'común') partes.push(tipo);
  partes.push(NOMBRES_ESTADO[estado ?? estadoEfectivo(celda.ubicacion)] ?? '');
  return partes.filter(Boolean).join(', ');
}
