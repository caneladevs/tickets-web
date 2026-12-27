import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localeEsAr from '@angular/common/locales/es-AR';
import { LOCALE_ID } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { EventoAnterior, EventoHome } from '../../shared/models/publico.model';
import { ANTERIORES_INICIALES, HomeComponent } from './home.component';

const evento = (n: number, extra: Partial<EventoHome> = {}): EventoHome => ({
  uuid: `uuid-${n}`,
  nombre: `Evento ${n}`,
  nombre_corto: null,
  orden: n,
  enlace: `evento-${n}`,
  carga_datos: false,
  cantidad_funciones: 1,
  proxima_funcion: {
    uuid: `f-${n}`,
    fecha_desde: '2027-03-12T23:30:00.000Z',
    fechaString: '12/03/2027 20:30',
    lugar: 'Teatro',
  },
  imagenes: { home: `uploads/tic_evento/${n}.png`, slider: null, sliders: [] },
  ...extra,
});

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

describe('HomeComponent', () => {
  let fixture: ComponentFixture<HomeComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        { provide: LOCALE_ID, useValue: 'es-AR' },
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function responder(eventos: EventoHome[], anteriores: EventoAnterior[] = [], entradas = 0) {
    http.expectOne('/api/publico/eventos').flush({ records: eventos, message: 'ok' });
    http.expectOne('/api/publico/eventos-anteriores').flush({ records: anteriores, message: 'ok' });
    http.expectOne('/api/publico/eventos/stats').flush({ records: { entradas }, message: 'ok' });
    fixture.detectChanges();
  }

  it('muestra skeletons mientras carga', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[aria-busy="true"]')).not.toBeNull();
    responder([]);
  });

  it('renderiza una tarjeta por evento con el enlace a su ficha', () => {
    responder([evento(1), evento(2, { carga_datos: true })]);
    const el = fixture.nativeElement as HTMLElement;
    const tarjetas = el.querySelectorAll('app-card-evento');
    expect(tarjetas.length).toBe(2);
    expect(el.querySelector('a[href="/evento/evento-1"]')).not.toBeNull();
    expect(el.textContent).toContain('Comprá tus bonos');
  });

  it('arma el slider solo con los eventos que tienen imagen slider u home', () => {
    responder([
      evento(1, { imagenes: { home: null, slider: 'uploads/s.png', sliders: ['uploads/s.png'] } }),
      evento(2, { imagenes: { home: null, slider: null, sliders: [] } }),
    ]);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-slider-eventos')).not.toBeNull();
    expect(el.querySelectorAll('app-slider-eventos img').length).toBe(1);
  });

  it('muestra el estado vacío sin eventos y el contador solo si hay ventas', () => {
    responder([], [], 0);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('no hay eventos con venta abierta');
    expect(el.querySelector('.cta__stat')).toBeNull();
  });

  it('muestra el contador de entradas vendidas', () => {
    responder([evento(1)], [], 48213);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.cta__stat-numero')?.textContent).toContain('48.213');
  });

  it('muestra el error cuando la API falla', () => {
    http
      .expectOne('/api/publico/eventos')
      .flush({ records: 500, message: 'Error' }, { status: 500, statusText: 'Error' });
    http.expectOne('/api/publico/eventos-anteriores').flush({ records: [], message: 'ok' });
    http.expectOne('/api/publico/eventos/stats').flush({ records: { entradas: 0 }, message: 'ok' });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('No pudimos cargar los eventos');
  });

  it('limita los eventos anteriores y los expande con "Ver más"', () => {
    const lista = Array.from({ length: ANTERIORES_INICIALES + 3 }, (_, i) => anterior(i));
    responder([evento(1)], lista);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-card-evento-anterior').length).toBe(ANTERIORES_INICIALES);
    const boton = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ver más'),
    );
    expect(boton).toBeDefined();
    boton?.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('app-card-evento-anterior').length).toBe(lista.length);
  });
});
