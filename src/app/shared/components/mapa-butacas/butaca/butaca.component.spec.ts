import { TestBed } from '@angular/core/testing';
import { BUTACA_TIPOS, UBICACION_ESTADOS } from '../../../../../common/globals';
import { ButacaComponent } from './butaca.component';

function crear(
  inputs: Partial<Record<'butaca' | 'estado' | 'editable' | 'size' | 'mostrarNumero', unknown>>,
) {
  const fixture = TestBed.createComponent(ButacaComponent);
  fixture.componentRef.setInput('butaca', {
    uuid: 'u1',
    fila: 1,
    columna: 2,
    numero: '2',
    id_tipo_butaca: BUTACA_TIPOS.NORMAL,
    id_estado: UBICACION_ESTADOS.LIBRE,
  });
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return fixture;
}

describe('ButacaComponent', () => {
  it('dibuja la butaca común con el color del estado y el número', () => {
    const f = crear({ estado: UBICACION_ESTADOS.OCUPADA });
    const svg = f.nativeElement.querySelector('svg') as SVGElement;
    expect(svg.getAttribute('fill')).toBe('#ce5148');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24.999 19.345');
    expect(f.nativeElement.querySelector('.butaca__numero')?.textContent?.trim()).toBe('2');
  });

  it('usa el ícono de discapacitado y el de bloqueada según el tipo', () => {
    const d = crear({
      butaca: {
        fila: 1,
        columna: 1,
        numero: '',
        id_tipo_butaca: BUTACA_TIPOS.DISCAPACITADO,
        id_estado: 1220,
      },
    });
    expect(d.nativeElement.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 64 64');
    const b = crear({
      butaca: {
        fila: 1,
        columna: 1,
        numero: '',
        id_tipo_butaca: BUTACA_TIPOS.BLOQUEADA,
        id_estado: 1220,
      },
    });
    expect(b.nativeElement.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 25 25');
    expect(b.nativeElement.querySelector('svg')?.getAttribute('fill')).toBe('#21a9e1');
  });

  it('en modo editable el doble clic habilita el número, emite al cambiarlo y escala por size', () => {
    const f = crear({ editable: true, size: 40 });
    const emitidos: string[] = [];
    f.componentInstance.changeNumero.subscribe((n) => emitidos.push(n));
    const input = f.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    (f.nativeElement.querySelector('.butaca') as HTMLElement).dispatchEvent(
      new MouseEvent('dblclick'),
    );
    f.detectChanges();
    expect(input.readOnly).toBe(false);
    input.value = 'F7';
    input.dispatchEvent(new Event('change'));
    expect(emitidos).toEqual(['F7']);
    expect((f.nativeElement as HTMLElement).style.getPropertyValue('--butaca-size')).toBe('40px');
  });

  it('con mostrarNumero=false no imprime el número', () => {
    const f = crear({ mostrarNumero: false });
    expect(f.nativeElement.querySelector('.butaca__numero')).toBeNull();
  });
});
