import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { of } from 'rxjs';
import { LISTA_ESPERA_ESTADOS } from '../../../../common/globals';
import { ApiResponse } from '../../../shared/models/api-response.model';
import { AvisoListaEspera } from '../../../shared/models/lista-espera.model';
import { AuthService } from '../../../shared/services/auth.service';
import { CompraService } from '../../../shared/services/compra.service';
import { ListaEsperaService } from '../../../shared/services/lista-espera.service';
import { ListaEsperaTokenComponent } from './lista-espera-token.component';

const ok = <T>(records: T): ApiResponse<T> => ({ status: 'success', message: 'OK', records });

const aviso = (extra: Partial<AvisoListaEspera> = {}): AvisoListaEspera => ({
  id: 1,
  uuid: 'le-1',
  id_estado: LISTA_ESPERA_ESTADOS.AVISADO,
  cantidad: 2,
  created_at: '2026-12-29T03:41:22.000Z',
  fecha_aviso: '2026-12-29T03:43:37.000Z',
  fecha_vence_aviso: '2026-12-30T03:43:37.000Z',
  token: 't-1',
  posicion: null,
  estadoString: 'Avisado',
  eventoString: 'Noche de Jazz',
  funcionString: '06/02/2027 12:00',
  seccionString: 'Campo',
  createdAtString: '29/12/2026 00:41',
  fechaVenceAvisoString: '30/12/2026 00:43',
  funcion: {
    uuid: 'f-1',
    fecha_desde: '2027-02-06T15:00:00.000Z',
    fechaString: '06/02/2027 12:00',
    evento: { nombre: 'Noche de Jazz', enlace: 'noche-de-jazz' },
  },
  seccion: { uuid: 's-1', nombre: 'Campo' },
  venta: null,
  vigente: true,
  venta_uuid: null,
  compro: false,
  ...extra,
});

describe('ListaEsperaTokenComponent', () => {
  let fixture: ComponentFixture<ListaEsperaTokenComponent>;
  let router: Router;
  const listaEspera = { porToken: vi.fn() };
  const compra = { reservar: vi.fn() };
  const messages = { add: vi.fn() };
  const auth = { mensajeError: (_e: unknown, porDefecto: string) => porDefecto };

  beforeEach(() => vi.clearAllMocks());

  const crear = async (respuesta: ApiResponse<AvisoListaEspera>) => {
    listaEspera.porToken.mockReturnValue(of(respuesta));
    await TestBed.configureTestingModule({
      imports: [ListaEsperaTokenComponent],
      providers: [
        provideRouter([]),
        providePrimeNG(),
        { provide: ListaEsperaService, useValue: listaEspera },
        { provide: CompraService, useValue: compra },
        { provide: MessageService, useValue: messages },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(ListaEsperaTokenComponent);
    fixture.componentRef.setInput('token', 't-1');
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('con el aviso vigente muestra el plazo y reserva con el token al comprar', async () => {
    const el = await crear(ok(aviso()));
    expect(listaEspera.porToken).toHaveBeenCalledWith('t-1');
    const plazo = el.querySelector('[data-test="plazo"]')!.textContent!.replace(/\s+/g, ' ');
    expect(plazo).toContain('Tenés hasta las 30/12/2026 00:43 hs para comprar 2 entradas en Campo');
    compra.reservar.mockReturnValue(of(ok({ uuid: 'v-9' })));
    await fixture.componentInstance['comprar']();
    expect(compra.reservar).toHaveBeenCalledWith({
      uuid_funcion: 'f-1',
      uuid_seccion: 's-1',
      cantidad: 2,
      token_lista_espera: 't-1',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-9', 'checkout']);
  });

  it('con el aviso vencido explica el plazo y ofrece volver al evento', async () => {
    const el = await crear(ok(aviso({ vigente: false, id_estado: LISTA_ESPERA_ESTADOS.VENCIDO })));
    expect(el.querySelector('[data-test="vencido"]')).not.toBeNull();
    expect(el.textContent).toContain('venció el 30/12/2026 00:43 hs');
    expect(el.querySelector('[data-test="comprar"]')).toBeNull();
    expect(el.querySelector('a[href="/evento/noche-de-jazz"]')).not.toBeNull();
  });

  it('si ya reservó con el aviso y la compra sigue viva, va directo al checkout', async () => {
    await crear(ok(aviso({ venta_uuid: 'v-5' })));
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-5', 'checkout']);
  });

  it('si ya compró lo dice; si el token es ajeno muestra el error de la API', async () => {
    let el = await crear(ok(aviso({ compro: true, id_estado: LISTA_ESPERA_ESTADOS.COMPRO })));
    expect(el.querySelector('[data-test="comprado"]')).not.toBeNull();
    TestBed.resetTestingModule();
    el = await crear({
      status: 'error',
      records: 404,
      message: 'El aviso no existe o no es de tu cuenta',
    } as unknown as ApiResponse<AvisoListaEspera>);
    expect(el.querySelector('[data-test="error"]')!.textContent).toContain(
      'El aviso no existe o no es de tu cuenta',
    );
  });

  it('con VENTA_EN_CURSO avisa y ofrece ir a esa compra', async () => {
    const el = await crear(ok(aviso()));
    compra.reservar.mockReturnValue(
      of({
        status: 'error',
        records: 409,
        message: 'Ya tenés una compra en curso.',
        code: 'VENTA_EN_CURSO',
        datos: { uuid: 'v-0' },
      } as ApiResponse<unknown>),
    );
    await fixture.componentInstance['comprar']();
    fixture.detectChanges();
    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({ summary: 'Ya tenés una compra en curso' }),
    );
    el.querySelector<HTMLButtonElement>('[data-test="ir-en-curso"] button')!.click();
    expect(router.navigate).toHaveBeenCalledWith(['/compra', 'v-0', 'checkout']);
  });
});
