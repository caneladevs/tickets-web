import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { BUTACA_TIPOS, SECCION_CONFIG_TIPOS, UBICACION_ESTADOS } from '../../../../common/globals';
import { MapaButacasComponent } from './mapa-butacas.component';
import { ModoMapa, SeccionMapa, UbicacionMapa } from './mapa-butacas.model';

function ubicaciones(
  filas: number,
  columnas: number,
  extra: (f: number, c: number) => Partial<UbicacionMapa> = () => ({}),
) {
  const lista: UbicacionMapa[] = [];
  for (let f = 1; f <= filas; f++) {
    for (let c = 1; c <= columnas; c++) {
      lista.push({
        uuid: `u-${f}-${c}`,
        fila: f,
        columna: c,
        numero: String(c),
        id_tipo_butaca: BUTACA_TIPOS.NORMAL,
        id_estado: UBICACION_ESTADOS.LIBRE,
        ...extra(f, c),
      });
    }
  }
  return lista;
}

const SECCION: SeccionMapa = {
  uuid: 's1',
  nombre: 'Platea',
  filas: 2,
  columnas: 3,
  configs: [
    { id_tipo: SECCION_CONFIG_TIPOS.ALIAS_FILA, referencia: 1, alias: 'A' },
    { id_tipo: SECCION_CONFIG_TIPOS.ALIAS_FILA, referencia: 2, alias: 'B' },
  ],
};

function crear(
  modo: ModoMapa,
  lista = ubicaciones(2, 3),
  seccion = SECCION,
  extra: Record<string, unknown> = {},
) {
  TestBed.configureTestingModule({
    providers: [{ provide: MessageService, useValue: { add: vi.fn() } }],
  });
  const fixture = TestBed.createComponent(MapaButacasComponent);
  fixture.componentRef.setInput('seccion', seccion);
  fixture.componentRef.setInput('ubicaciones', lista);
  fixture.componentRef.setInput('modo', modo);
  for (const [k, v] of Object.entries(extra)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const boton = (f: number, c: number) =>
    el.querySelector<HTMLButtonElement>(`button[data-fila="${f}"][data-columna="${c}"]`)!;
  return { fixture, el, boton, comp: fixture.componentInstance };
}

describe('MapaButacasComponent (lectura y selección)', () => {
  it('renderiza la grilla con alias de filas y una butaca por celda', () => {
    const { el } = crear('lectura');
    expect(el.querySelectorAll('tbody tr').length).toBe(2);
    expect(el.querySelectorAll('app-butaca').length).toBe(6 + 3); // grilla + leyenda sin estados de venta
    expect(el.querySelector('.mapa__cabecera--fila')?.textContent?.trim()).toBe('A');
    expect(el.querySelector('table')?.getAttribute('role')).toBe('grid');
  });

  it('en lectura los botones están deshabilitados y sin leyenda si se pide', () => {
    const { el, boton } = crear('lectura', undefined, undefined, { leyenda: false });
    expect(boton(1, 1).disabled).toBe(true);
    expect(el.querySelector('app-mapa-leyenda')).toBeNull();
  });

  it('selecciona y deselecciona disponibles, con aria y máximo', () => {
    const lista = ubicaciones(2, 3, (f, c) =>
      f === 1 && c === 2 ? { id_estado_funcion: UBICACION_ESTADOS.OCUPADA } : {},
    );
    const { fixture, boton, comp } = crear('seleccion', lista, SECCION, { maxSeleccion: 2 });
    const cambios: string[][] = [];
    comp.seleccionChange.subscribe((s) => cambios.push(s));
    const limites: number[] = [];
    comp.limiteAlcanzado.subscribe((n) => limites.push(n));

    boton(1, 1).click();
    boton(2, 3).click();
    fixture.detectChanges();
    expect(comp.seleccionadas()).toEqual(['u-1-1', 'u-2-3']);
    expect(boton(1, 1).getAttribute('aria-pressed')).toBe('true');
    expect(boton(1, 1).getAttribute('aria-label')).toBe('Fila A, butaca 1, seleccionada');

    boton(1, 3).click(); // supera el máximo
    expect(comp.seleccionadas().length).toBe(2);
    expect(limites).toEqual([2]);
    expect(TestBed.inject(MessageService).add).toHaveBeenCalled();

    boton(1, 2).click(); // ocupada: no cambia la selección
    expect(comp.seleccionadas().length).toBe(2);
    expect(boton(1, 2).classList.contains('mapa__butaca-boton--disponible')).toBe(false);

    boton(1, 1).click(); // quita
    expect(comp.seleccionadas()).toEqual(['u-2-3']);
    expect(cambios.length).toBe(3);
  });

  it('las flechas mueven el foco por la grilla saltando pasillos', () => {
    const lista = ubicaciones(2, 3).filter((u) => !(u.fila === 1 && u.columna === 2));
    const { el, boton } = crear('seleccion', lista);
    boton(1, 1).focus();
    el.querySelector('table')!.dispatchEvent(
      Object.assign(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }), {}),
    );
    boton(1, 1).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement).toBe(boton(1, 3));
    boton(1, 3).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(boton(2, 3));
  });

  it('renderiza 600 butacas (30 × 20) sin degradarse (cota holgada: la suite corre en paralelo)', () => {
    const inicio = performance.now();
    const { el } = crear('seleccion', ubicaciones(30, 20), { filas: 30, columnas: 20 });
    const ms = performance.now() - inicio;
    expect(el.querySelectorAll('button[data-fila]').length).toBe(600);
    expect(ms).toBeLessThan(3000);
    console.info(`render 600 butacas: ${ms.toFixed(0)} ms`);
  });
});
