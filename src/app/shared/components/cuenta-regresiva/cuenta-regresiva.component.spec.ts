import { TestBed } from '@angular/core/testing';
import { CuentaRegresivaComponent } from './cuenta-regresiva.component';

function crear(vencimiento: string | Date | null) {
  const fixture = TestBed.createComponent(CuentaRegresivaComponent);
  fixture.componentRef.setInput('vencimiento', vencimiento);
  fixture.detectChanges();
  return fixture;
}

describe('CuentaRegresivaComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-27T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('muestra los minutos y segundos que faltan', () => {
    const fixture = crear('2026-12-27T12:05:30Z');
    expect(fixture.nativeElement.textContent).toContain('05:30');
  });

  it('emite vencida una sola vez al llegar a cero', () => {
    const fixture = crear('2026-12-27T12:00:02Z');
    const vencida = vi.fn();
    fixture.componentInstance.vencida.subscribe(vencida);
    vi.advanceTimersByTime(1000);
    fixture.detectChanges();
    expect(vencida).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    fixture.detectChanges();
    expect(vencida).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('Tiempo agotado');
    vi.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(vencida).toHaveBeenCalledTimes(1);
  });

  it('marca como urgente por debajo del umbral', () => {
    const fixture = crear('2026-12-27T12:01:00Z');
    expect(fixture.nativeElement.querySelector('.cuenta--urgente')).not.toBeNull();
  });
});
