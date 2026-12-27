import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { VENTA_ESTADOS } from '../../../../common/globals';
import { AuthService } from '../../../shared/services/auth.service';
import { CompraDetalleComponent } from './compra-detalle.component';

const COMPRA = {
  uuid: 'v-1',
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
  codigo_retiro: 'ABC123',
  evento: { uuid: 'e-1', nombre: 'Noche de Jazz', enlace: 'jazz-en-el-lago' },
  ubicaciones: [
    {
      uuid: 'u-1',
      nro_entrada: 1,
      seccionString: 'Platea',
      ubicacionString: 'A-12',
      monto_total: 16500,
      seccion: { nombre: 'Platea', tiene_ubicacion: true },
    },
    {
      uuid: 'u-2',
      nro_entrada: 2,
      seccionString: 'Campo',
      ubicacionString: '',
      monto_total: 16500,
      seccion: { nombre: 'Campo', tiene_ubicacion: false },
    },
  ],
  pagos: [
    {
      uuid: 'p-1',
      id_estado: 1502,
      monto: 33000,
      cuotas: 1,
      created_at: '2026-12-27T13:00:00.000Z',
      pasarela: { descripcion: 'Mercado Pago' },
      estado: { descripcion: 'Aprobado' },
    },
  ],
};

describe('CompraDetalleComponent', () => {
  const messageService = { add: vi.fn() };
  let http: HttpTestingController;

  beforeEach(async () => {
    messageService.add.mockReset();
    await TestBed.configureTestingModule({
      imports: [CompraDetalleComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
        { provide: MessageService, useValue: messageService },
        {
          provide: AuthService,
          useValue: { mensajeError: (_e: unknown, porDefecto: string) => porDefecto },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function crear(compra: Record<string, unknown> | null = COMPRA) {
    const fixture = TestBed.createComponent(CompraDetalleComponent);
    fixture.componentRef.setInput('uuid', 'v-1');
    fixture.detectChanges();
    const req = http.expectOne('/api/tic-venta/web/v-1');
    if (compra) req.flush({ records: compra, message: 'ok' });
    else
      req.flush({ message: 'No existe', records: 404 }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    return fixture;
  }

  it('muestra entradas (butaca o cantidad), resumen, pagos y el botón de descarga', () => {
    const fixture = crear();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Platea · A-12');
    expect(texto).toContain('Campo');
    expect(texto).toContain('Mercado Pago');
    expect(texto).toContain('ABC123');
    expect(texto).toContain('Descargar entradas');
    expect(fixture.nativeElement.querySelector('a[href="/evento/jazz-en-el-lago"]')).toBeTruthy();
  });

  it('sin finalizar no ofrece la descarga y avisa que falta confirmar', () => {
    const fixture = crear({
      ...COMPRA,
      id_estado: VENTA_ESTADOS.PENDIENTE_PAGO,
      estadoString: 'Pendiente de pago',
    });
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).not.toContain('Descargar entradas');
    expect(texto).toContain('todavía no está confirmada');
  });

  it('reenvía el mail y avisa', () => {
    const fixture = crear();
    (fixture.componentInstance as unknown as { reenviar: () => void }).reenviar();
    const req = http.expectOne('/api/tic-venta/web/v-1/reenviar');
    expect(req.request.method).toBe('POST');
    req.flush({ records: null, message: 'Correo reenviado' });
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', detail: 'Correo reenviado' }),
    );
  });

  it('va a /error si la compra no es del comprador', () => {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    crear(null);
    expect(navegar).toHaveBeenCalledWith(['/error']);
  });
});
