import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeEsAr from '@angular/common/locales/es-AR';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { EventoAnterior } from '../../shared/models/publico.model';
import { EventosAnterioresComponent } from './eventos-anteriores.component';

const anterior = (n: number): EventoAnterior => ({
  uuid: `ant-${n}`,
  nombre: `Anterior ${n}`,
  nombre_corto: null,
  enlace: `anterior-${n}`,
  ultima_funcion: {
    uuid: `fa-${n}`,
    fecha_desde: '2026-01-10T23:00:00.000Z',
    fechaString: '10/01/2026 20:00',
    lugar: null,
  },
  tipo_venta: n % 2 ? 'BONO' : 'ENTRADA',
  imagen_home: null,
});

registerLocaleData(localeEsAr);

describe('EventosAnterioresComponent', () => {
  let fixture: ComponentFixture<EventosAnterioresComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventosAnterioresComponent],
      providers: [
        { provide: LOCALE_ID, useValue: 'es-AR' },
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EventosAnterioresComponent);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('pide todos los eventos anteriores y los lista con la cantidad', () => {
    const req = http.expectOne((r) => r.url === '/api/publico/eventos-anteriores');
    expect(req.request.params.get('todos')).toBe('1');
    req.flush({ records: [anterior(1), anterior(2), anterior(3)], message: 'ok' });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-card-evento-anterior').length).toBe(3);
    expect(el.querySelector('[data-test="cantidad"]')?.textContent).toContain('3 eventos');
  });

  it('muestra el vacío cuando no hay finalizados y el error con reintento si falla', () => {
    http
      .expectOne((r) => r.url === '/api/publico/eventos-anteriores')
      .flush({ records: [], message: 'ok' });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-test="vacio"]')).toBeTruthy();

    (fixture.componentInstance as unknown as { cargar(): void }).cargar();
    http
      .expectOne((r) => r.url === '/api/publico/eventos-anteriores')
      .flush({ message: 'error' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(el.querySelector('[data-test="error"]')).toBeTruthy();
  });
});
