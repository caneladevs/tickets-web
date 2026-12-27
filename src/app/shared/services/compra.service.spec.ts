import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { CompraService } from './compra.service';

describe('CompraService', () => {
  let service: CompraService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CompraService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reserva con POST tic-venta/web y devuelve la venta con status success', () => {
    let res: unknown;
    service
      .reservar({ uuid_funcion: 'f1', uuid_seccion: 's1', uuids_ubicacion: ['u1', 'u2'] })
      .subscribe((r) => (res = r));
    const req = http.expectOne('/api/tic-venta/web');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({
      uuid_funcion: 'f1',
      uuid_seccion: 's1',
      uuids_ubicacion: ['u1', 'u2'],
    });
    req.flush({ records: { uuid: 'v1', id_estado: 1200 }, message: 'Entradas reservadas' });
    expect(res).toMatchObject({ status: 'success', records: { uuid: 'v1' } });
  });

  it('un 409 con envelope llega como status error con su code y datos', () => {
    let res: unknown;
    service
      .reservar({ uuid_funcion: 'f1', uuid_seccion: 's1', cantidad: 2 })
      .subscribe((r) => (res = r));
    http.expectOne('/api/tic-venta/web').flush(
      {
        records: 409,
        message: 'Ya tenés una compra en curso',
        code: 'VENTA_EN_CURSO',
        datos: { uuid: 'v0' },
      },
      { status: 409, statusText: 'Conflict' },
    );
    expect(res).toMatchObject({ status: 'error', code: 'VENTA_EN_CURSO', datos: { uuid: 'v0' } });
  });

  it('pide el mapa público de la sección por función', () => {
    service.mapaSeccion('f1', 's1').subscribe();
    const req = http.expectOne('/api/publico/funcion/f1/seccion/s1/ubicaciones');
    expect(req.request.method).toBe('GET');
    req.flush({ records: { seccion: {}, ocupadas: 0, ubicaciones: [] }, message: 'ok' });
  });

  it('cancela con POST tic-venta/web/:uuid/cancelar', () => {
    service.cancelar('v1').subscribe();
    const req = http.expectOne('/api/tic-venta/web/v1/cancelar');
    expect(req.request.method).toBe('POST');
    req.flush({ records: null, message: 'Compra cancelada' });
  });
});
