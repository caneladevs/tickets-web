import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { EventoPublico, FuncionPublica, PromocionPublica } from '../../shared/models/publico.model';
import { EventoComponent, describirCuotas, urlEmbebible } from './evento.component';

const funcion = (n: number, extra: Partial<FuncionPublica> = {}): FuncionPublica => ({
  uuid: `f-${n}`,
  fecha_desde: `2027-03-1${n}T23:30:00.000Z`,
  fechaString: `1${n}/03/2027 20:30`,
  fecha_hasta: null,
  tiene_plano: true,
  mostrar_mapa: true,
  adicionales: false,
  carga_datos: false,
  reglamento_acepta: false,
  cantidad_max: 6,
  cantidad_min_compra: null,
  cantidad_max_compra: null,
  estado_venta: 'disponible',
  secciones: [],
  promociones: [],
  lugar: {
    nombre: 'Teatro del Lago',
    direccion: 'Av. Argentina 1250',
    localidad: 'Neuquén',
    lat: '-38.95',
    lng: '-68.06',
  },
  ...extra,
});

const PROMO_2X1: PromocionPublica = {
  id: 37,
  nombre: '2x1',
  detalle: null,
  texto: '2x1 llevando 2 entradas',
  automatica: true,
  cantidad_base: 2,
  cantidad_multiplo: 2,
  cantidad_minima: 2,
  es_porcentaje: true,
  monto: 50,
};

const EVENTO: EventoPublico = {
  uuid: 'ev-1',
  nombre: 'Noche de Jazz',
  nombre_corto: 'Jazz',
  descripcion: '<p>Una noche de <strong>jazz</strong>.</p><script>alert(1)</script>',
  enlace: 'noche-de-jazz',
  tyc: 'Sin cambios ni devoluciones.',
  video_url: 'https://www.youtube.com/watch?v=abc123xyz',
  bases_url: 'null',
  redes: {
    facebook: null,
    twitter: null,
    instagram: 'https://instagram.com/jazz',
    web: 'https://jazz.ar',
  },
  categoria: 'Teatro',
  productor: 'Producciones del Sur',
  imagenes: {
    encabezado: ['uploads/tic_evento/enc.png'],
    galeria: ['uploads/tic_evento/g1.png', 'uploads/tic_evento/g2.png'],
    home: ['uploads/tic_evento/home.png'],
    logo: [],
    slider: [],
    encabezado_mail: [],
  },
  funciones: [funcion(2), funcion(3)],
};

describe('EventoComponent', () => {
  let fixture: ComponentFixture<EventoComponent>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventoComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(EventoComponent);
    fixture.componentRef.setInput('enlace', 'noche-de-jazz');
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function responder(evento: EventoPublico = EVENTO) {
    http.expectOne('/api/publico/evento/noche-de-jazz').flush({ records: evento, message: 'ok' });
    fixture.detectChanges();
  }

  it('carga el título y los metadatos para compartir', () => {
    responder();
    const meta = TestBed.inject(Meta);
    const og = (clave: string) => meta.getTag(`property='og:${clave}'`)?.content;
    expect(og('title')).toContain('Noche de Jazz');
    expect(og('image')).toBe(`${location.origin}/api/uploads/tic_evento/enc.png`);
    expect(og('url')).toBe(`${location.origin}/evento/noche-de-jazz`);
  });

  it('muestra skeleton mientras carga y luego la ficha completa', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[aria-busy="true"]')).not.toBeNull();
    responder();
    expect(el.querySelector('h1')?.textContent).toContain('Noche de Jazz');
    expect(el.querySelectorAll('.funcion').length).toBe(2);
    expect(el.querySelector('.descripcion strong')?.textContent).toBe('jazz');
    expect(el.querySelector('.descripcion script')).toBeNull();
    expect(el.querySelectorAll('.galeria p-image').length).toBe(2);
    expect(el.querySelector('iframe')?.getAttribute('src')).toBe(
      'https://www.youtube.com/embed/abc123xyz',
    );
    expect(el.querySelectorAll('.redes__enlace').length).toBe(2);
    expect(el.textContent).not.toContain('Bases y condiciones');
    expect(TestBed.inject(Title).getTitle()).toContain('Noche de Jazz');
  });

  it('elige la primera función y navega a la selección de ubicaciones al comprar', () => {
    responder();
    const el = fixture.nativeElement as HTMLElement;
    const funciones = el.querySelectorAll<HTMLButtonElement>('.funcion');
    expect(funciones[0].classList).toContain('funcion--elegida');
    funciones[1].click();
    fixture.detectChanges();
    expect(funciones[1].classList).toContain('funcion--elegida');
    const comprar = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Comprá tus entradas'),
    );
    comprar?.click();
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'f-3', 'ubicaciones']);
  });

  it('anuncia la promoción abierta de cada función y la de la función elegida', () => {
    responder({ ...EVENTO, funciones: [funcion(2, { promociones: [PROMO_2X1] }), funcion(3)] });
    const el = fixture.nativeElement as HTMLElement;
    const etiquetas = el.querySelectorAll('[data-test="promo"]');
    expect(etiquetas.length).toBe(1);
    expect(etiquetas[0].textContent).toContain('2x1 llevando 2 entradas');
    expect(el.querySelector('[data-test="promo-elegida"]')?.textContent).toContain(
      'Se aplica sola',
    );
    el.querySelectorAll<HTMLButtonElement>('.funcion')[1].click();
    fixture.detectChanges();
    expect(el.querySelector('[data-test="promo-elegida"]')).toBeNull();
  });

  it('anuncia las cuotas de cada función y, para la elegida, el detalle por forma de pago', () => {
    responder({
      ...EVENTO,
      funciones: [
        funcion(2, {
          cuotas: {
            maximo_sin_interes: 3,
            maximo_con_recargo: 6,
            texto: 'Hasta 3 cuotas sin interés con Nave',
            por_forma_pago: [
              {
                id_forma_pago: 5,
                nombre: 'Nave',
                cuotas: [
                  { cantidad: 3, sin_interes: true, recargo_porcentaje: null, recargo_monto: null },
                  { cantidad: 6, sin_interes: false, recargo_porcentaje: 10, recargo_monto: null },
                ],
              },
            ],
          },
        }),
        funcion(3, {
          cuotas: {
            maximo_sin_interes: null,
            maximo_con_recargo: null,
            texto: null,
            por_forma_pago: [],
          },
        }),
      ],
    });
    const el = fixture.nativeElement as HTMLElement;
    const etiquetas = el.querySelectorAll('[data-test="cuotas"]');
    expect(etiquetas.length).toBe(1);
    expect(etiquetas[0].textContent).toContain('Hasta 3 cuotas sin interés con Nave');
    const detalle = el.querySelector('[data-test="cuotas-elegida"]');
    expect(detalle?.textContent).toContain('Hasta 3 cuotas sin interés con Nave');
    expect(detalle?.textContent).toContain('Nave: 3 cuotas sin interés · 6 cuotas (recargo 10%)');
    el.querySelectorAll<HTMLButtonElement>('.funcion')[1].click();
    fixture.detectChanges();
    expect(el.querySelector('[data-test="cuotas-elegida"]')).toBeNull();
  });

  it('anuncia por sección "Próximamente desde" y "Venta cerrada", y los límites por compra', () => {
    responder({
      ...EVENTO,
      funciones: [
        funcion(2, {
          cantidad_min_compra: 2,
          cantidad_max_compra: 4,
          secciones: [
            {
              uuid: 's-1',
              nombre: 'Platea',
              tiene_ubicacion: true,
              cantidad_min: null,
              cantidad_max: 4,
              estado_venta: 'proximamente',
              venta_desde: '2027-01-10T15:00:00.000Z',
              venta_hasta: null,
            },
            {
              uuid: 's-2',
              nombre: 'Campo',
              tiene_ubicacion: false,
              cantidad_min: null,
              cantidad_max: 4,
              estado_venta: 'cerrada',
              venta_desde: null,
              venta_hasta: '2026-01-01T00:00:00.000Z',
            },
            {
              uuid: 's-3',
              nombre: 'Pullman',
              tiene_ubicacion: false,
              cantidad_min: null,
              cantidad_max: 4,
              estado_venta: 'disponible',
              venta_desde: null,
              venta_hasta: null,
            },
          ],
        }),
      ],
    });
    const el = fixture.nativeElement as HTMLElement;
    const avisos = Array.from(el.querySelectorAll('[data-test="estado-seccion"]')).map((e) =>
      e.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(avisos).toEqual(['Platea: Próximamente desde 10/01 12:00', 'Campo: Venta cerrada']);
    expect(el.querySelector('[data-test="limites"]')?.textContent).toContain(
      'Mínimo 2 / Máximo 4 por compra',
    );
  });

  it('guarda el cupón que llega por link y lo anuncia en la ficha', () => {
    sessionStorage.clear();
    fixture.componentRef.setInput('cupon', 'socios25');
    fixture.detectChanges();
    responder();
    const el = fixture.nativeElement as HTMLElement;
    expect(sessionStorage.getItem('tickets.cupon')).toBe('SOCIOS25');
    expect(el.querySelector('[data-test="cupon-pendiente"]')?.textContent).toContain('SOCIOS25');
    sessionStorage.clear();
  });

  it('muestra el aviso cuando no hay funciones con venta', () => {
    responder({ ...EVENTO, funciones: [] });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('no tiene funciones con venta abierta');
    expect(el.querySelector('.comprar')).toBeNull();
  });

  it('va a /error si el evento no existe', () => {
    http
      .expectOne('/api/publico/evento/noche-de-jazz')
      .flush({ records: 404, message: 'No existe' }, { status: 404, statusText: 'Not Found' });
    expect(router.navigate).toHaveBeenCalledWith(['/error']);
  });

  it('arma el link a Google Maps con las coordenadas del lugar', () => {
    responder();
    const el = fixture.nativeElement as HTMLElement;
    const mapa = el.querySelector<HTMLAnchorElement>('a[href*="google.com/maps"]');
    expect(mapa?.href).toContain('-38.95%2C-68.06');
  });
});

describe('urlEmbebible', () => {
  it('convierte YouTube y Vimeo a su forma embebible y descarta valores vacíos', () => {
    expect(urlEmbebible('https://youtu.be/abc123xyz')).toBe(
      'https://www.youtube.com/embed/abc123xyz',
    );
    expect(urlEmbebible('https://vimeo.com/12345')).toBe('https://player.vimeo.com/video/12345');
    expect(urlEmbebible('https://otro.com/video')).toBe('https://otro.com/video');
    expect(urlEmbebible('null')).toBeNull();
    expect(urlEmbebible('')).toBeNull();
  });
});

describe('describirCuotas', () => {
  it('describe cada cuota con su recargo porcentual, fijo o sin interés', () => {
    expect(
      describirCuotas([
        { cantidad: 3, sin_interes: true, recargo_porcentaje: null, recargo_monto: null },
        { cantidad: 6, sin_interes: false, recargo_porcentaje: 12.5, recargo_monto: null },
        { cantidad: 12, sin_interes: false, recargo_porcentaje: null, recargo_monto: 1500 },
      ]),
    ).toBe('3 cuotas sin interés · 6 cuotas (recargo 12,50%) · 12 cuotas (recargo $1.500)');
  });
});
