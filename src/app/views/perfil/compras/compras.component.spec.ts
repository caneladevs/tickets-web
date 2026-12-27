import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { VENTA_ESTADOS } from '../../../../common/globals';
import { AuthService } from '../../../shared/services/auth.service';
import { ComprasComponent } from './compras.component';
import { severidadEstado } from './estado-venta';

function venta(extra: Record<string, unknown>) {
  return {
    uuid: String(extra['uuid'] ?? 'v-1'),
    id_estado: VENTA_ESTADOS.FINALIZADA,
    estadoString: 'Finalizada',
    eventoString: 'Noche de Jazz',
    funcionString: '12/03/2027 20:30',
    lugarString: 'Teatro del Lago',
    createdAtString: '27/12/2026 10:00',
    cantidad_entradas: 2,
    monto_subtotal: 30000,
    monto_promocion: 0,
    monto_envio: 0,
    monto_forma_pago: 0,
    monto_final: 33000,
    ubicaciones: [],
    pagos: [],
    ...extra,
  };
}

describe('ComprasComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComprasComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
        {
          provide: AuthService,
          useValue: { mensajeError: (_e: unknown, porDefecto: string) => porDefecto },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista las compras con su estado coloreado', () => {
    const fixture = TestBed.createComponent(ComprasComponent);
    fixture.detectChanges();
    http.expectOne('/api/tic-venta/web/mis-compras').flush({
      records: [
        venta({ uuid: 'v-1' }),
        venta({
          uuid: 'v-2',
          id_estado: VENTA_ESTADOS.PENDIENTE_PAGO,
          estadoString: 'Pendiente de pago',
        }),
      ],
      message: 'ok',
    });
    fixture.detectChanges();
    const items = fixture.nativeElement.querySelectorAll('a.compra');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Noche de Jazz');
    expect(items[0].textContent).toContain('2 entradas');
    expect(items[0].getAttribute('href')).toBe('/mi-perfil/compras/v-1');
    const etiquetas = fixture.nativeElement.querySelectorAll('p-tag');
    expect(etiquetas[0].textContent).toContain('Finalizada');
    expect(etiquetas[1].textContent).toContain('Pendiente de pago');
  });

  it('muestra el estado vacío sin compras', () => {
    const fixture = TestBed.createComponent(ComprasComponent);
    fixture.detectChanges();
    http.expectOne('/api/tic-venta/web/mis-compras').flush({ records: [], message: 'ok' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.compras__vacio')?.textContent).toContain(
      'Todavía no tenés compras',
    );
  });

  it('colorea los estados: finalizada verde, pendientes amarillo, canceladas rojo', () => {
    expect(severidadEstado(VENTA_ESTADOS.FINALIZADA)).toBe('success');
    expect(severidadEstado(VENTA_ESTADOS.PENDIENTE_PAGO_GATEWAY)).toBe('warn');
    expect(severidadEstado(VENTA_ESTADOS.CANCELADA_USUARIO)).toBe('danger');
    expect(severidadEstado(VENTA_ESTADOS.PAGO_RECHAZADO)).toBe('danger');
  });
});
