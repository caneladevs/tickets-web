import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ListaEsperaService } from './lista-espera.service';

describe('ListaEsperaService', () => {
  let service: ListaEsperaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ListaEsperaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('se anota con función, sección y cantidad', () => {
    service.anotar({ uuid_funcion: 'f-1', uuid_seccion: 's-1', cantidad: 2 }).subscribe();
    const req = http.expectOne('/api/tic-lista-espera/web');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ uuid_funcion: 'f-1', uuid_seccion: 's-1', cantidad: 2 });
    req.flush({ message: 'ok', records: { uuid: 'le-1' } });
  });

  it('convierte el 400 de sección con cupo en una respuesta con status error y code', () => {
    let respuesta: any;
    service
      .anotar({ uuid_funcion: 'f-1', uuid_seccion: 's-1', cantidad: 1 })
      .subscribe((res) => (respuesta = res));
    http
      .expectOne('/api/tic-lista-espera/web')
      .flush(
        { records: 400, message: 'Todavía hay lugares', code: 'SECCION_CON_CUPO' },
        { status: 400, statusText: 'Bad Request' },
      );
    expect(respuesta.status).toBe('error');
    expect(respuesta.code).toBe('SECCION_CON_CUPO');
  });

  it('lista las propias, da de baja y consulta el token', () => {
    service.mias().subscribe();
    http.expectOne('/api/tic-lista-espera/web/mias').flush({ message: 'ok', records: [] });
    service.baja('le-1').subscribe();
    const baja = http.expectOne('/api/tic-lista-espera/web/le-1');
    expect(baja.request.method).toBe('DELETE');
    baja.flush({ message: 'ok', records: null });
    service.porToken('t-1').subscribe();
    http
      .expectOne('/api/tic-lista-espera/web/token/t-1')
      .flush({ message: 'ok', records: { vigente: true } });
  });
});
