import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TransferenciaService } from './transferencia.service';

describe('TransferenciaService', () => {
  let service: TransferenciaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TransferenciaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('crea la transferencia con la entrada, el email y el mensaje', () => {
    service.crear({ uuid_entrada: 'e-1', email: 'ana@correo.com', mensaje: 'Tomá' }).subscribe();
    const req = http.expectOne('/api/tic-transferencia/web');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      uuid_entrada: 'e-1',
      email: 'ana@correo.com',
      mensaje: 'Tomá',
    });
    req.flush({ message: 'ok', records: { uuid: 't-1' } });
  });

  it('convierte el 409 de pendiente en una respuesta con status error, code y datos', () => {
    let respuesta: any;
    service
      .crear({ uuid_entrada: 'e-1', email: 'ana@correo.com' })
      .subscribe((res) => (respuesta = res));
    http.expectOne('/api/tic-transferencia/web').flush(
      {
        records: 409,
        message: 'La entrada ya tiene una transferencia pendiente',
        code: 'TRANSFERENCIA_PENDIENTE',
        datos: { uuid: 't-0' },
      },
      { status: 409, statusText: 'Conflict' },
    );
    expect(respuesta.status).toBe('error');
    expect(respuesta.code).toBe('TRANSFERENCIA_PENDIENTE');
    expect(respuesta.datos).toEqual({ uuid: 't-0' });
  });

  it('consulta las propias y el token, acepta, rechaza y cancela', () => {
    service.mis().subscribe();
    http
      .expectOne('/api/tic-transferencia/web/mis')
      .flush({ message: 'ok', records: { enviadas: [], recibidas: [] } });
    service.porToken('abc').subscribe();
    http
      .expectOne('/api/tic-transferencia/web/abc')
      .flush({ message: 'ok', records: { vigente: true } });
    service.aceptar('abc').subscribe();
    const aceptar = http.expectOne('/api/tic-transferencia/web/abc/aceptar');
    expect(aceptar.request.method).toBe('POST');
    aceptar.flush({ message: 'ok', records: { uuid: 't-1' } });
    service.rechazar('abc').subscribe();
    http
      .expectOne('/api/tic-transferencia/web/abc/rechazar')
      .flush({ message: 'ok', records: null });
    service.cancelar('t-1').subscribe();
    http
      .expectOne('/api/tic-transferencia/web/t-1/cancelar')
      .flush({ message: 'ok', records: null });
  });

  it('arma la URL del PDF de una entrada recibida', () => {
    expect(service.urlPdfEntrada('e-1')).toBe('/api/tic-transferencia/web/entrada/e-1/pdf');
  });
});
