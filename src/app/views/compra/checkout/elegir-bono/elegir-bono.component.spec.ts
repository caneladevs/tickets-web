import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CheckoutService } from '../../../../shared/services/checkout.service';
import { ElegirBonoComponent } from './elegir-bono.component';

describe('ElegirBonoComponent', () => {
  const bonosLibres = vi.fn();
  const montar = (extra: Record<string, unknown> = {}) => {
    TestBed.configureTestingModule({
      providers: [{ provide: CheckoutService, useValue: { bonosLibres } }],
    });
    const fixture = TestBed.createComponent(ElegirBonoComponent);
    fixture.componentRef.setInput('uuidVenta', 'v-1');
    fixture.componentRef.setInput('uuidSeccion', 's-1');
    for (const [k, v] of Object.entries(extra)) fixture.componentRef.setInput(k, v);
    const elegidos: number[] = [];
    fixture.componentInstance.elegido.subscribe((n) => elegidos.push(n));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const boton = (n: number) =>
      [...el.querySelectorAll<HTMLButtonElement>('.numero')].find(
        (b) => b.textContent?.trim() === String(n),
      );
    return { el, boton, elegidos };
  };
  const libres = (tramos: [number, number][], hasta = 250) =>
    of({ records: { numero_desde: 1, numero_hasta: hasta, libres: tramos }, message: '' });

  it('abre en la primera página con números libres y deja elegir solo esos', () => {
    bonosLibres.mockReturnValue(libres([[121, 130]]));
    const { el, boton, elegidos } = montar({ usados: [122] });
    expect(el.querySelectorAll('.numero').length).toBe(100);
    expect(el.textContent).toContain('9 números libres');
    expect(boton(120)!.disabled).toBe(true);
    expect(boton(122)!.disabled).toBe(true);
    boton(121)!.click();
    expect(elegidos).toEqual([121]);
  });

  it('al azar elige un número libre que no sea el actual ni uno ya usado', () => {
    bonosLibres.mockReturnValue(libres([[5, 7]]));
    const { el, elegidos } = montar({ actual: 5, usados: [6] });
    el.querySelector<HTMLButtonElement>('p-button button')!.click();
    expect(elegidos).toEqual([7]);
  });

  it('avisa si no quedan números o si no se pudieron cargar', () => {
    bonosLibres.mockReturnValue(libres([]));
    expect(montar().el.textContent).toContain('No quedan números libres');
    TestBed.resetTestingModule();
    bonosLibres.mockReturnValue(throwError(() => new Error('x')));
    expect(montar().el.textContent).toContain('No pudimos cargar los números');
  });
});
