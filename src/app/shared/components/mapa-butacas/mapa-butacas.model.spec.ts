import { BUTACA_TIPOS, UBICACION_ESTADOS } from '../../../../common/globals';
import {
  armarGrilla,
  colorButaca,
  esDisponible,
  etiquetaCelda,
  indicesAlias,
  UbicacionMapa,
} from './mapa-butacas.model';

const u = (fila: number, columna: number, extra: Partial<UbicacionMapa> = {}): UbicacionMapa => ({
  uuid: `u-${fila}-${columna}`,
  fila,
  columna,
  numero: String(columna),
  id_tipo_butaca: BUTACA_TIPOS.NORMAL,
  id_estado: UBICACION_ESTADOS.LIBRE,
  ...extra,
});

describe('armarGrilla', () => {
  it('arma filas × columnas desde inicio_filas y deja null los pasillos', () => {
    const grilla = armarGrilla({ filas: 2, columnas: 3, inicio_filas: 5 }, [u(5, 1), u(6, 3)]);
    expect(grilla.length).toBe(2);
    expect(grilla[0].map((c) => c.fila)).toEqual([5, 5, 5]);
    expect(grilla[0][0].ubicacion?.uuid).toBe('u-5-1');
    expect(grilla[0][1].ubicacion).toBeNull();
    expect(grilla[1][2].ubicacion?.uuid).toBe('u-6-3');
  });

  it('empieza en 1 sin inicio_filas e ignora ubicaciones fuera de la grilla', () => {
    const grilla = armarGrilla({ filas: 1, columnas: 2 }, [u(1, 1), u(9, 9)]);
    expect(grilla[0][0].fila).toBe(1);
    expect(grilla.flat().filter((c) => c.ubicacion).length).toBe(1);
  });

  it('sin columnas no hay filas', () => {
    expect(armarGrilla({ filas: 3, columnas: 0 }, [])).toEqual([]);
  });
});

describe('esDisponible y colorButaca', () => {
  it('solo es disponible la libre de tipo vendible; el estado de la función manda', () => {
    expect(esDisponible(u(1, 1))).toBe(true);
    expect(esDisponible(u(1, 1, { id_tipo_butaca: BUTACA_TIPOS.BLOQUEADA }))).toBe(false);
    expect(esDisponible(u(1, 1, { id_estado: UBICACION_ESTADOS.BLOQUEADA }))).toBe(false);
    expect(esDisponible(u(1, 1, { id_estado_funcion: UBICACION_ESTADOS.OCUPADA }))).toBe(false);
    expect(esDisponible(null)).toBe(false);
  });

  it('pinta por estado y el tipo bloqueada siempre de azul', () => {
    expect(colorButaca(BUTACA_TIPOS.NORMAL, UBICACION_ESTADOS.OCUPADA)).toBe('#ce5148');
    expect(colorButaca(BUTACA_TIPOS.BLOQUEADA, UBICACION_ESTADOS.LIBRE)).toBe('#21a9e1');
    expect(colorButaca(BUTACA_TIPOS.NORMAL, 9999)).toBe('#000000');
  });
});

describe('indicesAlias y etiquetaCelda', () => {
  it('separa alias de filas y columnas y descarta vacíos', () => {
    const { filas, columnas } = indicesAlias([
      { id_tipo: 1380, referencia: 1, alias: 'A' },
      { id_tipo: 1381, referencia: 2, alias: ' 2b ' },
      { id_tipo: 1380, referencia: 3, alias: '' },
    ]);
    expect(filas.get(1)).toBe('A');
    expect(columnas.get(2)).toBe('2b');
    expect(filas.has(3)).toBe(false);
  });

  it('describe la celda con alias, número, tipo y estado', () => {
    const celda = {
      fila: 1,
      columna: 12,
      ubicacion: u(1, 12, { id_tipo_butaca: BUTACA_TIPOS.DISCAPACITADO }),
    };
    expect(etiquetaCelda(celda, 'A', UBICACION_ESTADOS.SELECCIONADA)).toBe(
      'Fila A, butaca 12, discapacitado, seleccionada',
    );
    expect(etiquetaCelda({ fila: 2, columna: 3, ubicacion: null }, undefined, null)).toBe(
      'Fila 2, columna 3, vacío',
    );
  });
});
