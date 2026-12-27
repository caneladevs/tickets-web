import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { of } from 'rxjs';
import { VENTA_ESTADOS } from '../../../../common/globals';
import { ApiResponse } from '../../../shared/models/api-response.model';
import { VentaWeb } from '../../../shared/models/compra.model';
import { AnalyticsService } from '../../../shared/services/analytics.service';
import { AuthService } from '../../../shared/services/auth.service';
import { CheckoutService } from '../../../shared/services/checkout.service';
import { CompraService } from '../../../shared/services/compra.service';
import { EstadoCompraComponent, ResultadoRuta } from './estado.component';

registerLocaleData(localeEsAr);

const ok = <T>(records: T): ApiResponse<T> => ({ status: 'success', message: 'OK', records });

const venta = (id_estado: number, extra: Partial<VentaWeb> = {}): VentaWeb =>
  ({
    uuid: 'v-1',
    id_estado,
    estado: null,
    evento: { uuid: 'e-1', nombre: 'Jazz en el lago', enlace: 'jazz-en-el-lago' },
    funcion: { uuid: 'f-1', fecha_desde: '2027-03-12T23:30:00.000Z', lugar: { nombre: 'Teatro' } },
    cantidad_entradas: 1,
    monto_subtotal: 1100,
    monto_promocion: 0,
    monto_envio: 0,
    monto_forma_pago: 0,
    monto_final: 1100,
    codigo_rn: null,
    codigo_retiro: null,
    fecha_retiro: null,
    reglamento_aceptado: true,
    fecha_vencimiento: null,
    created_at: '2026-12-27T15:00:00.000Z',
    ubicaciones: [
      {
        uuid: 'vu-1',
        monto: 1000,
        monto_servicio: 100,
        monto_variacion: 0,
        monto_servicio_variacion: 0,
        monto_total: 1100,
        nro_entrada: 'RN-1',
        codigo_qr: 'QR',
        descartada: false,
        acreditada: false,
        fecha_acreditacion: null,
        seccion: { nombre: 'Platea', tiene_ubicacion: true },
        ubicacion: { uuid: 'u-1', fila: 1, columna: 2, numero: '12', descripcion: null },
        seccionString: 'Platea',
        ubicacionString: 'F: A B: 12',
        dato: null,
      },
    ],
    comprador: {
      nombre: 'Ana',
      apellido: 'Pérez',
      documento: '30111222',
      email: 'ana@tickets.local',
      telefono: null,
      localidad: null,
    },
    cuota: {
      cantidad: 1,
      monto_subtotal: 1100,
      monto_variacion: 0,
      monto_total: 1100,
      forma_pago: {
        id: 3,
        nombre: 'Transferencia',
        id_tipo: 1480,
        id_pasarela: null,
        admite_cuotas: false,
      },
    },
    ...extra,
  }) as VentaWeb;

describe('EstadoCompraComponent', () => {
  let fixture: ComponentFixture<EstadoCompraComponent>;
  let router: Router;
  const compra = { detalle: vi.fn() };
  const checkout = { pdf: vi.fn(), reenviar: vi.fn(), reintentar: vi.fn() };
  const analytics = { compraFinalizada: vi.fn() };
  const messages = { add: vi.fn() };
  const auth = { mensajeError: (_e: unknown, porDefecto: string) => porDefecto };

  const montar = async (v: VentaWeb, resultado: ResultadoRuta = 'retorno') => {
    compra.detalle.mockReturnValue(of(ok(v)));
    await TestBed.configureTestingModule({
      imports: [EstadoCompraComponent],
      providers: [
        provideRouter([]),
        providePrimeNG(),
        { provide: LOCALE_ID, useValue: 'es-AR' },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { resultado } } } },
        { provide: CompraService, useValue: compra },
        { provide: CheckoutService, useValue: checkout },
        { provide: AnalyticsService, useValue: analytics },
        { provide: MessageService, useValue: messages },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(EstadoCompraComponent);
    fixture.componentRef.setInput('uuid', 'v-1');
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.useRealTimers());

  it('finalizada: muestra el resumen, descarga el PDF, reenvía el correo y avisa a Analytics', async () => {
    const el = await montar(venta(VENTA_ESTADOS.FINALIZADA), 'exito');
    expect(el.querySelector('[data-test="finalizada"] h1')?.textContent).toContain(
      'ya tenés tus entradas',
    );
    expect(el.querySelector('[data-test="resumen"]')?.textContent).toContain('Platea');
    expect(el.querySelector('[data-test="total"]')?.textContent).toContain('1.100');
    expect(analytics.compraFinalizada).toHaveBeenCalledWith('v-1', 1100);

    const guardar = vi
      .spyOn(
        fixture.componentInstance as unknown as { guardarArchivo: (b: Blob, n: string) => void },
        'guardarArchivo',
      )
      .mockImplementation(() => undefined);
    checkout.pdf.mockReturnValue(of(new Blob(['%PDF'], { type: 'application/pdf' })));
    (el.querySelector('[data-test="descargar"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(checkout.pdf).toHaveBeenCalledWith('v-1');
    expect(guardar).toHaveBeenCalledWith(expect.any(Blob), 'entradas-v-1.pdf');

    checkout.reenviar.mockReturnValue(of(ok(null)));
    (el.querySelector('[data-test="reenviar"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(checkout.reenviar).toHaveBeenCalledWith('v-1');
    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        detail: expect.stringContaining('ana@tickets.local'),
      }),
    );
  });

  it('pendiente de pago manual: instrucciones con el código y reintentar vuelve al checkout', async () => {
    const el = await montar(venta(VENTA_ESTADOS.PENDIENTE_PAGO), 'pendiente');
    const texto = el.querySelector('[data-test="pendiente"]')?.textContent ?? '';
    expect(texto).toContain('pendiente de pago');
    expect(texto).toContain('Transferencia');
    expect(texto).toContain('V-1');
    checkout.reintentar.mockReturnValue(
      of(
        ok({
          pago: null,
          venta: { uuid: 'v-1', id_estado: VENTA_ESTADOS.CREADA, monto_final: 1100 },
          url_checkout: null,
        }),
      ),
    );
    (el.querySelector('[data-test="reintentar"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(checkout.reintentar).toHaveBeenCalledWith('v-1');
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-1', 'checkout']);
  });

  it('pendiente de pasarela: mensaje de pasarela sin el código manual', async () => {
    const el = await montar(
      venta(VENTA_ESTADOS.PENDIENTE_PAGO_GATEWAY, {
        cuota: {
          ...venta(1).cuota!,
          forma_pago: { ...venta(1).cuota!.forma_pago!, id_pasarela: 1240 },
        },
      }),
      'pendiente',
    );
    const texto = el.querySelector('[data-test="pendiente"]')?.textContent ?? '';
    expect(texto).toContain('pasarela');
    expect(texto).not.toContain('Guardá este código');
  });

  it('rechazada: ofrece volver a intentar', async () => {
    const el = await montar(venta(VENTA_ESTADOS.PAGO_RECHAZADO), 'error');
    expect(el.querySelector('[data-test="rechazada"]')).not.toBeNull();
    expect(el.querySelector('[data-test="reintentar"]')).not.toBeNull();
  });

  it('cancelada: ofrece volver a comprar al evento', async () => {
    const el = await montar(venta(VENTA_ESTADOS.CANCELADA_USUARIO), 'cancelada');
    expect(el.querySelector('[data-test="cancelada"]')).not.toBeNull();
    expect(el.querySelector('[data-test="cancelada"]')?.textContent).toContain('Volver a comprar');
  });

  it('en Creada vuelve al checkout', async () => {
    await montar(venta(VENTA_ESTADOS.CREADA), 'exito');
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-1', 'checkout'], {
      replaceUrl: true,
    });
  });

  it('en proceso de pago muestra "confirmando" y vuelve a consultar hasta que cambia', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const el = await montar(venta(VENTA_ESTADOS.PROCESO_PAGO), 'exito');
    expect(el.querySelector('[data-test="confirmando"]')).not.toBeNull();
    expect(compra.detalle).toHaveBeenCalledTimes(1);

    compra.detalle.mockReturnValue(of(ok(venta(VENTA_ESTADOS.FINALIZADA))));
    await vi.advanceTimersByTimeAsync(3000);
    fixture.detectChanges();
    expect(compra.detalle).toHaveBeenCalledTimes(2);
    expect(el.querySelector('[data-test="finalizada"]')).not.toBeNull();
    expect(analytics.compraFinalizada).toHaveBeenCalledWith('v-1', 1100);
  });
});
