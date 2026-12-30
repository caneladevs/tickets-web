import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { of } from 'rxjs';
import { TRANSFERENCIA_ESTADOS } from '../../../common/globals';
import { ApiResponse } from '../../shared/models/api-response.model';
import { LandingTransferencia } from '../../shared/models/transferencia.model';
import { AuthService } from '../../shared/services/auth.service';
import { TransferenciaService } from '../../shared/services/transferencia.service';
import { TransferenciaTokenComponent } from './transferencia-token.component';

const ok = <T>(records: T): ApiResponse<T> => ({ status: 'success', message: 'OK', records });

const landing = (extra: Partial<LandingTransferencia> = {}): LandingTransferencia => ({
  uuid: 't-1',
  id_estado: TRANSFERENCIA_ESTADOS.PENDIENTE,
  estadoString: 'Pendiente',
  vigente: true,
  fecha_vence: '2027-01-01T14:06:17.000Z',
  fechaVenceString: '01/01/2027 11:06',
  mensaje: 'Te paso mi entrada',
  origen: 'Comprador F7',
  email_destino_oculto: 'c***@tickets.local',
  evento: { nombre: 'Noche de Jazz', enlace: 'noche-de-jazz' },
  funcion: {
    uuid: 'f-1',
    fecha_desde: '2027-02-06T15:00:00.000Z',
    fechaString: '06/02/2027 12:00',
  },
  lugar: 'Teatro',
  seccion: 'Campo',
  ubicacion: null,
  ...extra,
});

describe('TransferenciaTokenComponent', () => {
  let fixture: ComponentFixture<TransferenciaTokenComponent>;
  let router: Router;
  const transferencia = { porToken: vi.fn(), aceptar: vi.fn(), rechazar: vi.fn() };
  const messages = { add: vi.fn() };
  const auth = {
    logueado: signal(false),
    returnUrl: signal<string | null>(null),
    mensajeError: (_e: unknown, porDefecto: string) => porDefecto,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    auth.logueado.set(false);
    auth.returnUrl.set(null);
  });

  const crear = async (respuesta: ApiResponse<LandingTransferencia>) => {
    transferencia.porToken.mockReturnValue(of(respuesta));
    await TestBed.configureTestingModule({
      imports: [TransferenciaTokenComponent],
      providers: [
        provideRouter([]),
        providePrimeNG(),
        { provide: TransferenciaService, useValue: transferencia },
        { provide: MessageService, useValue: messages },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(TransferenciaTokenComponent);
    fixture.componentRef.setInput('token', 'abc');
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('sin sesión deja el link como destino para quien ingresa desde el encabezado', async () => {
    await crear(ok(landing()));
    expect(auth.returnUrl()).toBe('/transferencia/abc');
  });

  it('un link que ya no sirve no cambia el destino del ingreso', async () => {
    await crear(ok(landing({ vigente: false })));
    expect(auth.returnUrl()).toBeNull();
  });

  it('sin sesión muestra los datos y manda al login guardando la vuelta al token', async () => {
    const el = await crear(ok(landing()));
    expect(transferencia.porToken).toHaveBeenCalledWith('abc');
    expect(el.querySelector('[data-test="sin-sesion"]')).not.toBeNull();
    const texto = el.textContent!.replace(/\s+/g, ' ');
    expect(texto).toContain('Comprador F7 te transfirió una entrada');
    expect(texto).toContain('Noche de Jazz');
    expect(texto).toContain('Campo');
    expect(texto).toContain('Te paso mi entrada');
    expect(texto).toContain('01/01/2027 11:06');
    expect(el.querySelector('[data-test="aceptar"]')).toBeNull();
    el.querySelector<HTMLButtonElement>('[data-test="login"] button')!.click();
    expect(auth.returnUrl()).toBe('/transferencia/abc');
    expect(router.navigate).toHaveBeenCalledWith(['/sesion', 'login']);
    el.querySelector<HTMLButtonElement>('[data-test="registro"] button')!.click();
    expect(router.navigate).toHaveBeenCalledWith(['/sesion', 'registro']);
  });

  it('con sesión acepta y muestra el éxito con el link a mis compras', async () => {
    auth.logueado.set(true);
    const el = await crear(ok(landing()));
    expect(el.querySelector('[data-test="vigente"]')).not.toBeNull();
    transferencia.aceptar.mockReturnValue(
      of(
        ok({
          uuid: 't-1',
          uuid_entrada: 'e-1',
          uuid_venta: 'v-1',
          evento: { nombre: 'Noche de Jazz', enlace: 'noche-de-jazz' },
        }),
      ),
    );
    await fixture.componentInstance['aceptar']();
    fixture.detectChanges();
    expect(transferencia.aceptar).toHaveBeenCalledWith('abc');
    expect(el.querySelector('[data-test="aceptada"]')).not.toBeNull();
    expect(el.querySelector('[data-test="mis-compras"]')).not.toBeNull();
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }));
  });

  it('con sesión rechaza y lo dice', async () => {
    auth.logueado.set(true);
    const el = await crear(ok(landing()));
    transferencia.rechazar.mockReturnValue(of(ok({ uuid: 't-1' })));
    await fixture.componentInstance['rechazar']();
    fixture.detectChanges();
    expect(el.querySelector('[data-test="rechazada"]')).not.toBeNull();
  });

  it('si venció entre medio, recarga la landing y muestra que no está vigente', async () => {
    auth.logueado.set(true);
    const el = await crear(ok(landing()));
    transferencia.porToken.mockReturnValue(
      of(ok(landing({ vigente: false, id_estado: TRANSFERENCIA_ESTADOS.VENCIDA }))),
    );
    transferencia.aceptar.mockReturnValue(
      of({
        status: 'error',
        records: 409,
        message: 'La transferencia venció',
        code: 'TRANSFERENCIA_VENCIDA',
      } as ApiResponse<unknown>),
    );
    await fixture.componentInstance['aceptar']();
    fixture.detectChanges();
    expect(el.querySelector('[data-test="no-vigente"]')).not.toBeNull();
    expect(el.querySelector('[data-test="estado"]')!.textContent).toContain(
      'venció el 01/01/2027 11:06',
    );
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
  });

  it('explica una ya aceptada o cancelada, y el error de la API con un token inválido', async () => {
    let el = await crear(
      ok(
        landing({
          vigente: false,
          id_estado: TRANSFERENCIA_ESTADOS.CANCELADA,
          estadoString: 'Cancelada',
        }),
      ),
    );
    expect(el.querySelector('[data-test="estado"]')!.textContent).toContain(
      'canceló la transferencia',
    );
    TestBed.resetTestingModule();
    el = await crear({
      status: 'error',
      records: 404,
      message: 'La transferencia no existe o ya no está disponible',
    } as unknown as ApiResponse<LandingTransferencia>);
    expect(el.querySelector('[data-test="error"]')!.textContent).toContain(
      'La transferencia no existe o ya no está disponible',
    );
  });
});
