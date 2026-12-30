import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { Subject, of } from 'rxjs';
import { BUTACA_TIPOS, SECCION_CONFIG_TIPOS, UBICACION_ESTADOS } from '../../../../common/globals';
import { ApiResponse } from '../../../shared/models/api-response.model';
import { MapaSeccionPublico, VentaWeb } from '../../../shared/models/compra.model';
import { PromocionPublica, SeccionPublica } from '../../../shared/models/publico.model';
import { AnalyticsService } from '../../../shared/services/analytics.service';
import { CompraService } from '../../../shared/services/compra.service';
import { ListaEsperaService } from '../../../shared/services/lista-espera.service';
import { PublicoService } from '../../../shared/services/publico.service';
import { UbicacionesComponent } from './ubicaciones.component';

const ok = <T>(records: T): ApiResponse<T> => ({ status: 'success', records, message: 'ok' });

const seccion = (n: number, extra: Partial<SeccionPublica> = {}): SeccionPublica => ({
  uuid: `s-${n}`,
  nombre: `Sección ${n}`,
  descripcion: null,
  tiene_ubicacion: true,
  cantidad: 40,
  disponibles: 40,
  disponible: true,
  cantidad_max: 2,
  precio: { uuid: `p-${n}`, es_porcentaje: true, monto: 1000, servicio: 100, total: 1100 },
  ...extra,
});

const MAPA: MapaSeccionPublico = {
  seccion: {
    uuid: 's-1',
    nombre: 'Sección 1',
    tiene_ubicacion: true,
    filas: 1,
    columnas: 4,
    inicio_filas: 1,
    cantidad: 4,
    configs: [{ id_tipo: SECCION_CONFIG_TIPOS.ALIAS_FILA, referencia: 1, alias: 'A' }],
  },
  ocupadas: 1,
  ubicaciones: [1, 2, 3, 4].map((c) => ({
    uuid: `u-${c}`,
    fila: 1,
    columna: c,
    numero: String(c),
    descripcion: null,
    id_tipo_butaca: BUTACA_TIPOS.NORMAL,
    id_estado: UBICACION_ESTADOS.LIBRE,
    id_estado_funcion: c === 4 ? UBICACION_ESTADOS.OCUPADA : UBICACION_ESTADOS.LIBRE,
  })),
};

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

registerLocaleData(localeEsAr);

describe('UbicacionesComponent', () => {
  let fixture: ComponentFixture<UbicacionesComponent>;
  let el: HTMLElement;
  let router: Router;
  const publico = { seccionesFuncion: vi.fn(), promocionesFuncion: vi.fn() };
  const compra = {
    mapaSeccion: vi.fn(),
    reservar: vi.fn(),
    activa: vi.fn(),
    cancelar: vi.fn(),
  };
  const listaEspera = { mias: vi.fn(), anotar: vi.fn() };
  const analytics = { seleccionarUbicaciones: vi.fn() };
  const messages = { add: vi.fn() };

  async function crear(
    secciones: SeccionPublica[] = [
      seccion(1),
      seccion(2, { disponible: false, disponibles: 0 }),
      seccion(3, { tiene_ubicacion: false, disponibles: 5, cantidad_max: 0 }),
    ],
    promociones: PromocionPublica[] = [],
  ) {
    publico.seccionesFuncion.mockReturnValue(of(ok(secciones)));
    publico.promocionesFuncion.mockReturnValue(of(ok(promociones)));
    compra.mapaSeccion.mockReturnValue(of(ok(MAPA)));
    listaEspera.mias.mockReturnValue(of(ok([])));
    TestBed.configureTestingModule({
      imports: [UbicacionesComponent],
      providers: [
        provideRouter([]),
        providePrimeNG(),
        { provide: LOCALE_ID, useValue: 'es-AR' },
        { provide: PublicoService, useValue: publico },
        { provide: CompraService, useValue: compra },
        { provide: ListaEsperaService, useValue: listaEspera },
        { provide: AnalyticsService, useValue: analytics },
        { provide: MessageService, useValue: messages },
      ],
    });
    fixture = TestBed.createComponent(UbicacionesComponent);
    fixture.componentRef.setInput('uuidFuncion', 'f-1');
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await fixture.whenStable();
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  }

  const botonSeccion = (uuid: string) =>
    el.querySelector<HTMLButtonElement>(`button[data-seccion="${uuid}"]`)!;
  const abrir = async (uuid: string) => {
    botonSeccion(uuid).click();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const abrirMapa = async () => {
    await abrir('s-1');
    el.querySelector<HTMLButtonElement>('[data-test="modo-mapa"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const butaca = (c: number) =>
    el.querySelector<HTMLButtonElement>(`button[data-fila="1"][data-columna="${c}"]`)!;
  const texto = (sel: string) => el.querySelector(sel)?.textContent?.trim() ?? '';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lista las secciones con precio y disponibilidad; la agotada queda deshabilitada', async () => {
    await crear();
    expect(publico.seccionesFuncion).toHaveBeenCalledWith('f-1', null);
    expect(el.querySelectorAll('button.seccion').length).toBe(3);
    expect(botonSeccion('s-1').textContent).toContain('Sección 1');
    expect(botonSeccion('s-1').textContent).toContain('1.100');
    expect(botonSeccion('s-1').textContent).toContain('40 disponibles');
    expect(botonSeccion('s-2').disabled).toBe(true);
    expect(botonSeccion('s-2').textContent).toContain('Agotada');
  });

  it('en una sección numerada carga el mapa y limita la selección a cantidad_max', async () => {
    await crear();
    await abrirMapa();
    expect(compra.mapaSeccion).toHaveBeenCalledWith('f-1', 's-1', { actualizado: false });
    expect(el.querySelectorAll('app-mapa-butacas button[data-fila]').length).toBe(4);
    butaca(1).click();
    butaca(2).click();
    butaca(3).click(); // tercera: supera cantidad_max = 2
    fixture.detectChanges();
    expect(texto('[data-test="entradas"]')).toBe('2');
    expect(texto('[data-test="total"]')).toContain('2.200');
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
    // la ocupada no se puede elegir
    butaca(4).click();
    fixture.detectChanges();
    expect(texto('[data-test="entradas"]')).toBe('2');
  });

  it('anuncia la promoción abierta y guía al comprador según la cantidad elegida', async () => {
    await crear(undefined, [PROMO_2X1]);
    expect(publico.promocionesFuncion).toHaveBeenCalledWith('f-1');
    expect(texto('[data-test="promo"]')).toContain('2x1 llevando 2 entradas');
    expect(el.querySelector('[data-test="aviso-promo"]')).toBeNull();
    botonSeccion('s-3').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(texto('[data-test="aviso-promo"]')).toContain('Agregá 1 entrada más para el 2x1');
    fixture.componentInstance['cantidad'].set(2);
    fixture.detectChanges();
    expect(texto('[data-test="aviso-promo"]')).toContain('2x1 aplicado');
    fixture.componentInstance['cantidad'].set(3);
    fixture.detectChanges();
    expect(texto('[data-test="aviso-promo"]')).toContain('aplicado a 2 entradas');
    expect(texto('[data-test="aviso-promo"]')).toContain('Agregá 1 más');
  });

  it('en una numerada arranca en "Mejores lugares" y reserva por cantidad, sin pedir el mapa', async () => {
    await crear();
    await abrir('s-1');
    expect(compra.mapaSeccion).not.toHaveBeenCalled();
    expect(el.querySelector('app-mapa-butacas')).toBeNull();
    fixture.componentInstance['cantidad'].set(2);
    fixture.detectChanges();
    expect(texto('[data-test="total"]')).toContain('2.200');
    compra.reservar.mockReturnValue(of(ok({ uuid: 'v-1' })));
    await fixture.componentInstance['reservar']();
    expect(compra.reservar).toHaveBeenCalledWith({
      uuid_funcion: 'f-1',
      uuid_seccion: 's-1',
      cantidad: 2,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-1', 'checkout']);
  });

  it('si no quedan juntas pregunta, y al aceptar reserva separadas', async () => {
    await crear();
    await abrir('s-1');
    fixture.componentInstance['cantidad'].set(2);
    compra.reservar.mockReturnValue(
      of({ status: 'error', code: 'SIN_BUTACAS_JUNTAS', message: 'x' } as ApiResponse<unknown>),
    );
    await fixture.componentInstance['reservar']();
    expect(fixture.componentInstance['dialogoSeparadas']()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
    compra.reservar.mockReturnValue(of(ok({ uuid: 'v-3' })));
    await fixture.componentInstance['aceptarSeparadas']();
    expect(compra.reservar).toHaveBeenLastCalledWith({
      uuid_funcion: 'f-1',
      uuid_seccion: 's-1',
      cantidad: 2,
      permitir_separadas: true,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-3', 'checkout']);
  });

  it('desde ese aviso puede pasar al mapa', async () => {
    await crear();
    await abrir('s-1');
    fixture.componentInstance['dialogoSeparadas'].set(true);
    fixture.componentInstance['pasarAlMapa']();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance['dialogoSeparadas']()).toBe(false);
    expect(el.querySelector('app-mapa-butacas')).not.toBeNull();
    expect(fixture.componentInstance['entradas']()).toBe(0);
  });

  it('reserva las butacas elegidas y navega al checkout', async () => {
    await crear();
    await abrirMapa();
    butaca(1).click();
    butaca(3).click();
    fixture.detectChanges();
    compra.reservar.mockReturnValue(
      of(ok({ uuid: 'v-1', id_estado: 1200, monto_final: 2200, fecha_vencimiento: 'x' })),
    );
    await fixture.componentInstance['reservar']();
    expect(compra.reservar).toHaveBeenCalledWith({
      uuid_funcion: 'f-1',
      uuid_seccion: 's-1',
      uuids_ubicacion: ['u-1', 'u-3'],
    });
    expect(analytics.seleccionarUbicaciones).toHaveBeenCalledWith('f-1', 2);
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-1', 'checkout']);
  });

  it('muestra "Próximamente desde" y "Venta cerrada" en las secciones con ventana, y el mínimo/máximo al elegir', async () => {
    await crear([
      seccion(1, {
        disponible: false,
        estado_venta: 'proximamente',
        venta_desde: '2027-01-10T15:00:00.000Z',
      }),
      seccion(2, { disponible: false, estado_venta: 'cerrada' }),
      seccion(3, { tiene_ubicacion: false, disponibles: 10, cantidad_min: 2, cantidad_max: 4 }),
    ]);
    expect(botonSeccion('s-1').disabled).toBe(true);
    expect(botonSeccion('s-1').textContent).toContain('Próximamente desde 10/01 12:00');
    expect(botonSeccion('s-2').textContent).toContain('Venta cerrada');
    botonSeccion('s-3').click();
    await fixture.whenStable();
    fixture.detectChanges();
    // arranca en el mínimo y no pasa el máximo
    expect(fixture.componentInstance['cantidad']()).toBe(2);
    expect(fixture.componentInstance['maxCantidad']()).toBe(4);
    expect(texto('[data-test="limites"]')).toContain('Mínimo 2 / Máximo 4 por compra');
  });

  it('manda el cupón pendiente al listar secciones y al reservar, y muestra el mensaje si rechaza la cantidad', async () => {
    sessionStorage.setItem('tickets.cupon', 'SOCIOSWEB');
    try {
      await crear([seccion(3, { tiene_ubicacion: false, disponibles: 5, cantidad_max: 0 })]);
      expect(publico.seccionesFuncion).toHaveBeenCalledWith('f-1', 'SOCIOSWEB');
      botonSeccion('s-3').click();
      await fixture.whenStable();
      fixture.detectChanges();
      compra.reservar.mockReturnValue(
        of({
          status: 'error',
          code: 'CANTIDAD_MINIMA',
          message: 'En Sección 3 la compra mínima es de 2 entradas',
        } as ApiResponse<unknown>),
      );
      await fixture.componentInstance['reservar']();
      expect(compra.reservar).toHaveBeenCalledWith({
        uuid_funcion: 'f-1',
        uuid_seccion: 's-3',
        cantidad: 1,
        codigo_cupon: 'SOCIOSWEB',
      });
      expect(messages.add).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: 'En Sección 3 la compra mínima es de 2 entradas',
        }),
      );
      expect(router.navigate).not.toHaveBeenCalled();
    } finally {
      sessionStorage.clear();
    }
  });

  it('en una sección sin ubicación reserva por cantidad, acotada a lo disponible', async () => {
    await crear();
    botonSeccion('s-3').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compra.mapaSeccion).not.toHaveBeenCalled();
    expect(el.querySelector('p-inputnumber')).not.toBeNull();
    expect(fixture.componentInstance['maxCantidad']()).toBe(5);
    fixture.componentInstance['cantidad'].set(3);
    fixture.detectChanges();
    expect(texto('[data-test="total"]')).toContain('3.300');
    compra.reservar.mockReturnValue(
      of(ok({ uuid: 'v-2', id_estado: 1200, monto_final: 3300, fecha_vencimiento: 'x' })),
    );
    await fixture.componentInstance['reservar']();
    expect(compra.reservar).toHaveBeenCalledWith({
      uuid_funcion: 'f-1',
      uuid_seccion: 's-3',
      cantidad: 3,
    });
  });

  it('en una sección general agotada ofrece "Avisarme si se libera" y se anota con la cantidad', async () => {
    await crear([
      seccion(1),
      seccion(2, { disponible: false, disponibles: 0 }), // numerada: sin lista de espera
      seccion(4, { tiene_ubicacion: false, disponible: false, disponibles: 0, cantidad_max: 4 }),
    ]);
    expect(el.querySelectorAll('[data-test="avisarme"]').length).toBe(1);
    el.querySelector<HTMLButtonElement>('[data-test="avisarme"]')!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance['dialogoListaEspera']()).toBe(true);
    expect(fixture.componentInstance['maxListaEspera']()).toBe(4);
    fixture.componentInstance['cantidadListaEspera'].set(2);
    listaEspera.anotar.mockReturnValue(
      of(
        ok({
          uuid: 'le-1',
          cantidad: 2,
          posicion: 3,
          seccion: { uuid: 's-4', nombre: 'Sección 4' },
          funcion: { uuid: 'f-1' },
        }),
      ),
    );
    await fixture.componentInstance['anotarme']();
    fixture.detectChanges();
    expect(listaEspera.anotar).toHaveBeenCalledWith({
      uuid_funcion: 'f-1',
      uuid_seccion: 's-4',
      cantidad: 2,
    });
    expect(fixture.componentInstance['dialogoListaEspera']()).toBe(false);
    expect(el.querySelector('[data-test="avisarme"]')).toBeNull();
    expect(texto('[data-test="en-lista-espera"]')).toContain('puesto 3');
  });

  it('si la sección volvió a tener cupo al anotarse, cierra el diálogo y recarga las secciones', async () => {
    await crear([seccion(4, { tiene_ubicacion: false, disponible: false, disponibles: 0 })]);
    el.querySelector<HTMLButtonElement>('[data-test="avisarme"]')!.click();
    listaEspera.anotar.mockReturnValue(
      of({
        status: 'error',
        records: 400,
        message: 'Todavía hay lugares',
        code: 'SECCION_CON_CUPO',
      } as ApiResponse<unknown>),
    );
    publico.seccionesFuncion.mockClear();
    await fixture.componentInstance['anotarme']();
    expect(fixture.componentInstance['dialogoListaEspera']()).toBe(false);
    expect(publico.seccionesFuncion).toHaveBeenCalledTimes(1);
    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'info', summary: 'Hay lugares disponibles' }),
    );
  });

  it('con VENTA_EN_CURSO abre el diálogo y permite continuar con la compra en curso', async () => {
    await crear();
    botonSeccion('s-3').click();
    await fixture.whenStable();
    fixture.detectChanges();
    compra.reservar.mockReturnValue(
      of({
        status: 'error',
        records: 409,
        message: 'Ya tenés una compra en curso.',
        code: 'VENTA_EN_CURSO',
        datos: { uuid: 'v-0' },
      } as ApiResponse<unknown>),
    );
    compra.activa.mockReturnValue(
      of(ok({ uuid: 'v-0', fecha_vencimiento: null, evento: { nombre: 'Jazz' } } as VentaWeb)),
    );
    await fixture.componentInstance['reservar']();
    fixture.detectChanges();
    expect(fixture.componentInstance['dialogoEnCurso']()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
    fixture.componentInstance['continuarEnCurso']();
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-0', 'checkout']);
  });

  it('con VENTA_EN_CURSO "cancelar y empezar de nuevo" cancela la anterior y reintenta', async () => {
    await crear();
    botonSeccion('s-3').click();
    await fixture.whenStable();
    fixture.detectChanges();
    const respuestas = new Subject<ApiResponse<unknown>>();
    compra.reservar
      .mockReturnValueOnce(
        of({
          status: 'error',
          records: 409,
          message: 'en curso',
          code: 'VENTA_EN_CURSO',
          datos: { uuid: 'v-0' },
        } as ApiResponse<unknown>),
      )
      .mockReturnValueOnce(
        of(ok({ uuid: 'v-9', id_estado: 1200, monto_final: 1100, fecha_vencimiento: 'x' })),
      );
    compra.activa.mockReturnValue(of(ok({ uuid: 'v-0', fecha_vencimiento: null } as VentaWeb)));
    compra.cancelar.mockReturnValue(of(ok(null)));
    await fixture.componentInstance['reservar']();
    await fixture.componentInstance['cancelarYReintentar']();
    expect(compra.cancelar).toHaveBeenCalledWith('v-0');
    expect(compra.reservar).toHaveBeenCalledTimes(2);
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-9', 'checkout']);
    respuestas.complete();
  });

  it('con UBICACION_OCUPADA avisa, limpia la selección y recarga el mapa', async () => {
    await crear();
    await abrirMapa();
    butaca(1).click();
    fixture.detectChanges();
    compra.reservar.mockReturnValue(
      of({
        status: 'error',
        records: 409,
        message: 'ocupada',
        code: 'UBICACION_OCUPADA',
      } as ApiResponse<unknown>),
    );
    await fixture.componentInstance['reservar']();
    fixture.detectChanges();
    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({ summary: 'Butaca ocupada' }),
    );
    expect(fixture.componentInstance['seleccionadas']()).toEqual([]);
    expect(compra.mapaSeccion).toHaveBeenCalledTimes(2);
  });
});
