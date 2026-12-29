import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';
import { LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { of } from 'rxjs';
import { VENTA_ESTADOS } from '../../../../common/globals';
import { ApiResponse } from '../../../shared/models/api-response.model';
import { OpcionesCheckout } from '../../../shared/models/checkout.model';
import { VentaWeb } from '../../../shared/models/compra.model';
import { AnalyticsService } from '../../../shared/services/analytics.service';
import { AuthService } from '../../../shared/services/auth.service';
import { CheckoutService } from '../../../shared/services/checkout.service';
import { CompraService } from '../../../shared/services/compra.service';
import { CheckoutComponent, sufijoCuota } from './checkout.component';

registerLocaleData(localeEsAr);

const ok = <T>(records: T): ApiResponse<T> => ({ status: 'success', message: 'OK', records });
const error = (message: string, code?: string): ApiResponse<never> =>
  ({ status: 'error', message, records: null, code }) as unknown as ApiResponse<never>;

const venta = (extra: Partial<VentaWeb> = {}): VentaWeb =>
  ({
    uuid: 'v-1',
    id_estado: VENTA_ESTADOS.CREADA,
    estado: null,
    evento: { uuid: 'e-1', nombre: 'Jazz en el lago', enlace: 'jazz-en-el-lago' },
    funcion: { uuid: 'f-1', fecha_desde: '2027-03-12T23:30:00.000Z', lugar: { nombre: 'Teatro' } },
    cantidad_entradas: 2,
    monto_subtotal: 2200,
    monto_promocion: 0,
    monto_envio: 0,
    monto_forma_pago: 0,
    monto_final: 2200,
    codigo_retiro: null,
    fecha_retiro: null,
    reglamento_aceptado: false,
    fecha_vencimiento: new Date(Date.now() + 15 * 60_000).toISOString(),
    created_at: '2026-12-27T15:00:00.000Z',
    ubicaciones: [
      {
        uuid: 'vu-1',
        monto: 1000,
        monto_servicio: 100,
        monto_variacion: 0,
        monto_servicio_variacion: 0,
        monto_total: 1100,
        nro_entrada: null,
        codigo_qr: null,
        descartada: false,
        acreditada: false,
        fecha_acreditacion: null,
        seccion: { nombre: 'Campo', tiene_ubicacion: false },
        ubicacion: null,
        seccionString: 'Campo',
        ubicacionString: '',
        dato: null,
      },
      {
        uuid: 'vu-2',
        monto: 1000,
        monto_servicio: 100,
        monto_variacion: 0,
        monto_servicio_variacion: 0,
        monto_total: 1100,
        nro_entrada: null,
        codigo_qr: null,
        descartada: false,
        acreditada: false,
        fecha_acreditacion: null,
        seccion: { nombre: 'Campo', tiene_ubicacion: false },
        ubicacion: null,
        seccionString: 'Campo',
        ubicacionString: '',
        dato: null,
      },
    ],
    comprador: null,
    ...extra,
  }) as VentaWeb;

const opciones = (extra: Partial<OpcionesCheckout> = {}): OpcionesCheckout => ({
  venta: {
    uuid: 'v-1',
    id_estado: VENTA_ESTADOS.CREADA,
    cantidad_entradas: 2,
    monto_subtotal: 2200,
    monto_promocion: 0,
    monto_envio: 0,
    monto_forma_pago: 0,
    monto_final: 2200,
    fecha_vencimiento: null,
    reglamento_aceptado: false,
  },
  funcion: {
    uuid: 'f-1',
    fecha_desde: '2027-03-12T23:30:00.000Z',
    cantidad_max: 6,
    carga_datos: false,
    adicionales: false,
    reglamento_acepta: false,
  },
  evento: {
    nombre: 'Jazz en el lago',
    enlace: 'jazz-en-el-lago',
    tyc: 'Sin cambios.',
    bases_url: null,
  },
  campos_entrada: ['nombre', 'apellido', 'documento', 'email', 'telefono'],
  formas_pago: [
    {
      id: 3,
      nombre: 'Efectivo en boletería',
      sigla: 'EF',
      descripcion: null,
      id_tipo: 1480,
      id_pasarela: 1245,
      admite_cuotas: false,
      logoUrl: null,
      contado: { total: 2200 },
      cuotas: [],
    },
    {
      id: 4,
      nombre: 'Tarjeta de crédito',
      sigla: 'TC',
      descripcion: 'Hasta 3 cuotas',
      id_tipo: 1481,
      id_pasarela: 1240,
      admite_cuotas: true,
      logoUrl: 'uploads/tic_forma_pago/mp.png',
      contado: { total: 2200 },
      cuotas: [
        {
          id: 101,
          cantidad: 1,
          variacion: 0,
          total: 2200,
          monto_cuota: 2200,
          importe_cuota: 2200,
          sin_interes: true,
          recargo_porcentaje: null,
        },
        {
          id: 102,
          cantidad: 3,
          variacion: 220,
          total: 2420,
          monto_cuota: 806.67,
          importe_cuota: 806.67,
          sin_interes: false,
          recargo_porcentaje: 10,
        },
      ],
    },
  ],
  formas_envio: [
    { id: 9, nombre: 'Retiro en boletería', detalle: null, datos_adicionales: false, monto: 0 },
  ],
  promociones: [],
  promocion_sugerida: null,
  ...extra,
});

const PROMO_2X1 = {
  id: 37,
  nombre: '2x1',
  detalle: null,
  texto: '2x1 llevando 2 entradas',
  id_validacion: 1460,
  automatica: true,
  cantidad_base: 2,
  cantidad_multiplo: 2,
  cantidad_minima: 2,
  es_porcentaje: true,
  monto: 50,
};

describe('CheckoutComponent', () => {
  let fixture: ComponentFixture<CheckoutComponent>;
  let router: Router;
  const compra = { detalle: vi.fn(), cancelar: vi.fn() };
  const checkout = { opciones: vi.fn(), completar: vi.fn(), pagar: vi.fn(), numeroBono: vi.fn() };
  const analytics = { iniciarCheckout: vi.fn() };
  const messages = { add: vi.fn() };
  const auth = {
    usuario: signal({
      uuid: 'u-1',
      email: 'ana@tickets.local',
      nombre: 'Ana',
      apellido: 'Pérez',
      documento: '30111222',
      celular: null,
      perfilCompleto: true,
      emailVerificado: true,
    }),
    mensajeError: (_e: unknown, porDefecto: string) => porDefecto,
  };

  const montar = async (v = venta(), o = opciones()) => {
    compra.detalle.mockReturnValue(of(ok(v)));
    checkout.opciones.mockReturnValue(of(ok(o)));
    fixture = TestBed.createComponent(CheckoutComponent);
    fixture.componentRef.setInput('uuid', 'v-1');
    // La carga encadena detalle, opciones y, si hay sugerencias, completar + opciones de nuevo.
    for (let i = 0; i < 3; i++) {
      await fixture.whenStable();
      await Promise.resolve();
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [CheckoutComponent],
      providers: [
        provideRouter([]),
        providePrimeNG(),
        ConfirmationService,
        { provide: LOCALE_ID, useValue: 'es-AR' },
        { provide: CompraService, useValue: compra },
        { provide: CheckoutService, useValue: checkout },
        { provide: AnalyticsService, useValue: analytics },
        { provide: MessageService, useValue: messages },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  it('carga la venta y las opciones, precarga al comprador y avisa a Analytics', async () => {
    const el = await montar();
    expect(el.querySelector('h1')?.textContent).toContain('Completá tu compra');
    expect((el.querySelector('#c-nombre') as HTMLInputElement).value).toBe('Ana');
    expect((el.querySelector('#c-documento') as HTMLInputElement).value).toBe('30111222');
    expect(el.querySelectorAll('[data-test="formas-pago"] .opcion').length).toBe(2);
    expect(el.querySelector('[data-test="total"]')?.textContent).toContain('2.200');
    expect(analytics.iniciarCheckout).toHaveBeenCalledWith('v-1');
  });

  it('si la venta no está en Creada ni Rechazada manda al estado de la compra', async () => {
    await montar(venta({ id_estado: VENTA_ESTADOS.FINALIZADA }));
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-1', 'retorno'], {
      replaceUrl: true,
    });
    expect(checkout.opciones).not.toHaveBeenCalled();
  });

  it('al elegir una forma de pago con cuotas las muestra con el monto por cuota y guarda', async () => {
    const el = await montar();
    checkout.completar.mockReturnValue(of(ok(venta({ monto_final: 2200 }))));
    const radios = el.querySelectorAll<HTMLInputElement>('input[name="forma_pago"]');
    radios[1].click();
    await fixture.whenStable();
    fixture.detectChanges();
    const cuotas = el.querySelectorAll('[data-test="cuotas"] .cuota');
    expect(cuotas.length).toBe(2);
    expect(cuotas[1].textContent).toContain('3 cuotas de');
    expect(cuotas[1].textContent).toContain('806,67');
    expect(cuotas[1].textContent).toContain('(recargo 10%)');
    expect(checkout.completar).toHaveBeenCalledWith(
      'v-1',
      expect.objectContaining({ id_forma_pago: 4, id_cuota: 101 }),
    );
    // al elegir las 3 cuotas el total pasa a ser el de la cuota
    checkout.completar.mockReturnValue(of(ok(venta({ monto_forma_pago: 220, monto_final: 2420 }))));
    el.querySelectorAll<HTMLInputElement>('input[name="cuota"]')[1].click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(checkout.completar).toHaveBeenLastCalledWith(
      'v-1',
      expect.objectContaining({ id_forma_pago: 4, id_cuota: 102 }),
    );
    expect(el.querySelector('[data-test="total"]')?.textContent).toContain('2.420');
    // el resumen repite la elección con el importe por cuota y el recargo
    const resumen = el.querySelector('[data-test="resumen-cuotas"]');
    expect(resumen?.textContent).toContain('3 cuotas de');
    expect(resumen?.textContent).toContain('806,67');
    expect(resumen?.textContent).toContain('(recargo 10%)');
  });

  it('aplica un cupón mandándolo a completar y muestra el error si no existe', async () => {
    const el = await montar();
    const input = el.querySelector<HTMLInputElement>('#cupon')!;
    input.value = 'promo10';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    checkout.completar.mockReturnValue(of(error('El cupón no existe', 'CUPON_INEXISTENTE')));
    (el.querySelector('[data-test="cupon"] p-button button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(checkout.completar).toHaveBeenCalledWith(
      'v-1',
      expect.objectContaining({ codigo_cupon: 'PROMO10', id_promocion: null }),
    );
    expect(el.querySelector('[data-test="error-cupon"]')?.textContent).toContain('no existe');

    checkout.completar.mockReturnValue(
      of(
        ok(
          venta({
            monto_promocion: -220,
            monto_final: 1980,
            cupon: { id: 1, codigo: 'PROMO10' },
            promocion: { id: 21, nombre: '10% off' },
          }),
        ),
      ),
    );
    (el.querySelector('[data-test="cupon"] p-button button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[data-test="cupon"]')?.textContent).toContain('PROMO10');
    expect(el.querySelector('[data-test="total"]')?.textContent).toContain('1.980');
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }));
  });

  it('preselecciona y aplica la promoción sugerida al entrar, y el comprador puede quitarla', async () => {
    sessionStorage.clear();
    checkout.completar.mockReturnValue(
      of(
        ok(
          venta({
            monto_promocion: -1100,
            monto_final: 1100,
            promocion: { id: 37, nombre: '2x1' },
          }),
        ),
      ),
    );
    const el = await montar(
      venta(),
      opciones({ promociones: [PROMO_2X1], promocion_sugerida: 37 }),
    );
    expect(checkout.completar).toHaveBeenCalledWith(
      'v-1',
      expect.objectContaining({ id_promocion: 37, codigo_cupon: null }),
    );
    const radios = el.querySelectorAll<HTMLInputElement>('input[name="promocion"]');
    expect(radios[1].checked).toBe(true);
    expect(el.querySelector('[data-test="promo-automatica"]')?.textContent).toContain(
      'Aplicada automáticamente',
    );
    expect(el.querySelector('[data-test="total"]')?.textContent).toContain('1.100');

    checkout.completar.mockReturnValue(of(ok(venta())));
    radios[0].click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(checkout.completar).toHaveBeenLastCalledWith(
      'v-1',
      expect.objectContaining({ id_promocion: null }),
    );
    expect(el.querySelector('[data-test="promo-automatica"]')).toBeNull();
  });

  it('no aplica la sugerida si la venta ya tiene promoción o cupón', async () => {
    sessionStorage.clear();
    await montar(
      venta({ promocion: { id: 37, nombre: '2x1' }, monto_promocion: -1100, monto_final: 1100 }),
      opciones({ promociones: [PROMO_2X1], promocion_sugerida: 37 }),
    );
    expect(checkout.completar).not.toHaveBeenCalled();
  });

  it('aplica solo el cupón que llegó por link y lo consume del storage', async () => {
    sessionStorage.setItem('tickets.cupon', 'SOCIOS25');
    checkout.completar.mockReturnValue(
      of(
        ok(
          venta({
            monto_promocion: -550,
            monto_final: 1650,
            cupon: { id: 1, codigo: 'SOCIOS25' },
            promocion: { id: 40, nombre: 'Socios 25%' },
          }),
        ),
      ),
    );
    const el = await montar(
      venta(),
      opciones({ promociones: [PROMO_2X1], promocion_sugerida: 37 }),
    );
    expect(checkout.completar).toHaveBeenCalledTimes(1);
    expect(checkout.completar).toHaveBeenCalledWith(
      'v-1',
      expect.objectContaining({ codigo_cupon: 'SOCIOS25', id_promocion: null }),
    );
    expect(el.querySelector('[data-test="cupon"]')?.textContent).toContain('SOCIOS25');
    expect(sessionStorage.getItem('tickets.cupon')).toBeNull();
  });

  it('no paga sin forma de pago ni sin aceptar el reglamento cuando es obligatorio', async () => {
    const el = await montar(
      venta(),
      opciones({ funcion: { ...opciones().funcion, reglamento_acepta: true } }),
    );
    const pagar = el.querySelector('[data-test="pagar"] button') as HTMLButtonElement;
    pagar.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[data-test="error-pago"]')?.textContent).toContain('forma de pago');

    checkout.completar.mockReturnValue(of(ok(venta())));
    el.querySelectorAll<HTMLInputElement>('input[name="forma_pago"]')[0].click();
    await fixture.whenStable();
    pagar.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[data-test="error-pago"]')?.textContent).toContain('reglamento');
    expect(checkout.pagar).not.toHaveBeenCalled();
  });

  it('paga: guarda todo, pide el pago y manda a la pasarela si hay url', async () => {
    const el = await montar();
    checkout.completar.mockReturnValue(of(ok(venta())));
    checkout.pagar.mockReturnValue(
      of(
        ok({
          pago: { uuid: 'p-1', id_estado: 1500, monto: 2200 },
          venta: { uuid: 'v-1', id_estado: VENTA_ESTADOS.PROCESO_PAGO, monto_final: 2200 },
          url_checkout: 'https://mp.test/checkout/abc',
        }),
      ),
    );
    const irA = vi
      .spyOn(fixture.componentInstance as unknown as { irA: (u: string) => void }, 'irA')
      .mockImplementation(() => undefined);
    el.querySelectorAll<HTMLInputElement>('input[name="forma_pago"]')[1].click();
    await fixture.whenStable();
    (el.querySelector('[data-test="pagar"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(checkout.completar).toHaveBeenLastCalledWith(
      'v-1',
      expect.objectContaining({
        id_forma_pago: 4,
        comprador: expect.objectContaining({ documento: '30111222', email: 'ana@tickets.local' }),
      }),
    );
    expect(checkout.pagar).toHaveBeenCalledWith('v-1', { id_forma_pago: 4, id_cuota: 101 });
    expect(irA).toHaveBeenCalledWith('https://mp.test/checkout/abc');
  });

  it('sin pasarela (pago manual) va al estado de la compra', async () => {
    const el = await montar();
    checkout.completar.mockReturnValue(of(ok(venta())));
    checkout.pagar.mockReturnValue(
      of(
        ok({
          pago: null,
          venta: { uuid: 'v-1', id_estado: VENTA_ESTADOS.PENDIENTE_PAGO, monto_final: 2200 },
          url_checkout: null,
        }),
      ),
    );
    el.querySelectorAll<HTMLInputElement>('input[name="forma_pago"]')[0].click();
    await fixture.whenStable();
    (el.querySelector('[data-test="pagar"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-1', 'retorno']);
  });

  it('con carga de datos arma un formulario por entrada y lo manda en datos_entradas', async () => {
    const el = await montar(
      venta(),
      opciones({
        funcion: { ...opciones().funcion, carga_datos: true },
        campos_entrada: ['nombre', 'documento'],
      }),
    );
    const grupos = el.querySelectorAll('[data-test="datos-entradas"] fieldset');
    expect(grupos.length).toBe(2);
    expect(grupos[0].querySelectorAll('input').length).toBe(2);
    for (const [i, nombre] of ['Ana', 'Luis'].entries()) {
      const n = el.querySelector<HTMLInputElement>(`#e-${i}-nombre`)!;
      n.value = nombre;
      n.dispatchEvent(new Event('input'));
      const d = el.querySelector<HTMLInputElement>(`#e-${i}-documento`)!;
      d.value = `1000${i}`;
      d.dispatchEvent(new Event('input'));
    }
    checkout.completar.mockReturnValue(of(ok(venta())));
    el.querySelectorAll<HTMLInputElement>('input[name="forma_pago"]')[0].click();
    await fixture.whenStable();
    expect(checkout.completar).toHaveBeenCalledWith(
      'v-1',
      expect.objectContaining({
        datos_entradas: [
          { uuid_venta_ubicacion: 'vu-1', nombre: 'Ana', documento: '10000' },
          { uuid_venta_ubicacion: 'vu-2', nombre: 'Luis', documento: '10001' },
        ],
      }),
    );
  });

  it('bonos con número automático: no pide el número y avisa que se asigna al confirmar', async () => {
    const base = venta();
    const automaticos = {
      ...base,
      ubicaciones: base.ubicaciones.map((u) => ({
        ...u,
        seccion: {
          uuid: 'sec-1',
          nombre: 'Bono',
          tiene_ubicacion: false,
          numero_desde: 1,
          numero_hasta: 100,
          numero_automatico: true,
        },
        seccionString: 'Bono',
      })),
    };
    const el = await montar(automaticos, opciones());
    expect(el.querySelector('[data-test="datos-entradas"]')).toBeNull();
    expect(el.querySelector('[data-test="bono"]')).toBeNull();
    expect(el.querySelector('[data-test="bono-automatico"]')!.textContent).toContain(
      'se asigna automáticamente',
    );
  });

  it('bonos numerados: pide un número por entrada dentro del rango, sin repetir y libre en la función', async () => {
    const base = venta();
    const conBonos = {
      ...base,
      ubicaciones: base.ubicaciones.map((u) => ({
        ...u,
        seccion: {
          uuid: 's-1',
          nombre: 'Bono',
          tiene_ubicacion: false,
          numero_desde: 1,
          numero_hasta: 100,
        },
        seccionString: 'Bono',
      })),
    };
    checkout.numeroBono.mockImplementation((_uuid: string, numero: string) =>
      of(ok({ numero, disponible: numero !== '7', en_rango: true })),
    );
    const el = await montar(conBonos, opciones());
    const paso = el.querySelector('[data-test="datos-entradas"]')!;
    expect(paso.querySelector('h2')!.textContent).toContain('Elegí el número de cada bono');
    const n0 = el.querySelector<HTMLInputElement>('#e-0-numero')!;
    const n1 = el.querySelector<HTMLInputElement>('#e-1-numero')!;
    expect(n0).toBeTruthy();
    expect(n1).toBeTruthy();
    const escribir = (input: HTMLInputElement, valor: string) => {
      input.value = valor;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    };
    // fuera de rango
    escribir(n0, '150');
    expect(el.querySelectorAll('[data-test="bono"] .p-error')[0].textContent).toContain(
      'Tiene que estar entre 1 y 100',
    );
    // repetido en la compra
    escribir(n0, '9');
    escribir(n1, '09');
    expect(el.querySelectorAll('[data-test="bono"] .p-error')[0].textContent).toContain(
      'Ya usaste este número',
    );
    // vendido en la función: lo informa la API al salir del campo
    escribir(n1, '7');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(checkout.numeroBono).toHaveBeenCalledWith('v-1', '7', 's-1');
    expect(el.querySelectorAll('[data-test="bono"] .p-error')[0].textContent).toContain(
      'no está disponible',
    );
    escribir(n1, '8');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelectorAll('[data-test="bono"] .p-error').length).toBe(0);
    // se manda en datos.numero, normalizado
    checkout.completar.mockReturnValue(of(ok(conBonos)));
    el.querySelectorAll<HTMLInputElement>('input[name="forma_pago"]')[0].click();
    await fixture.whenStable();
    expect(checkout.completar).toHaveBeenCalledWith(
      'v-1',
      expect.objectContaining({
        datos_entradas: [
          { uuid_venta_ubicacion: 'vu-1', datos: { numero: '9' } },
          { uuid_venta_ubicacion: 'vu-2', datos: { numero: '8' } },
        ],
      }),
    );
  });
});

describe('sufijoCuota', () => {
  const base = { id: 1, variacion: 0, total: 100, monto_cuota: 100, importe_cuota: 100 };
  it('"sin interés", "(recargo N%)" o "(con interés)"; nada para un pago', () => {
    expect(sufijoCuota({ ...base, cantidad: 1, sin_interes: true, recargo_porcentaje: null })).toBe(
      '',
    );
    expect(sufijoCuota({ ...base, cantidad: 3, sin_interes: true, recargo_porcentaje: null })).toBe(
      ' sin interés',
    );
    expect(sufijoCuota({ ...base, cantidad: 6, sin_interes: false, recargo_porcentaje: 10 })).toBe(
      ' (recargo 10%)',
    );
    expect(
      sufijoCuota({ ...base, cantidad: 6, sin_interes: false, recargo_porcentaje: 12.5 }),
    ).toBe(' (recargo 12,50%)');
    expect(
      sufijoCuota({ ...base, cantidad: 6, sin_interes: false, recargo_porcentaje: null }),
    ).toBe(' (con interés)');
  });
});
