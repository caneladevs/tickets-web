import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  let service: CheckoutService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CheckoutService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide las opciones de la venta sin loader global', () => {
    let formas = 0;
    service.opciones('v-1').subscribe((res) => (formas = res.records.formas_pago.length));
    const req = http.expectOne('/api/tic-venta/web/v-1/opciones');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ message: 'OK', records: { formas_pago: [{ id: 1 }, { id: 2 }] } });
    expect(formas).toBe(2);
  });

  it('completa con PATCH y devuelve la ficha', () => {
    let estado = '';
    service
      .completar('v-1', { id_forma_pago: 3, codigo_cupon: 'PROMO10' })
      .subscribe((res) => (estado = res.status));
    const req = http.expectOne('/api/tic-venta/web/v-1/completar');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ id_forma_pago: 3, codigo_cupon: 'PROMO10' });
    req.flush({ message: 'OK', records: { uuid: 'v-1', id_estado: 1200 } });
    expect(estado).toBe('success');
  });

  it('paga y devuelve la url de la pasarela', () => {
    let url: string | null = null;
    service.pagar('v-1', { id_forma_pago: 3 }).subscribe((res) => (url = res.records.url_checkout));
    const req = http.expectOne('/api/tic-venta/web/v-1/pagar');
    expect(req.request.method).toBe('POST');
    req.flush({
      message: 'OK',
      records: { pago: null, venta: { uuid: 'v-1' }, url_checkout: 'https://mp/x' },
    });
    expect(url).toBe('https://mp/x');
  });

  it('reintenta el pago', () => {
    service.reintentar('v-1').subscribe();
    const req = http.expectOne('/api/tic-venta/web/v-1/reintentar-pago');
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'OK', records: null });
  });

  it('descarga el PDF como blob con la cookie de sesión', () => {
    let blob: Blob | null = null;
    service.pdf('v-1').subscribe((b) => (blob = b));
    const req = http.expectOne('/api/tic-venta/web/v-1/pdf');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.withCredentials).toBe(true);
    req.flush(new Blob(['%PDF'], { type: 'application/pdf' }));
    expect(blob).not.toBeNull();
    expect((blob as unknown as Blob).type).toBe('application/pdf');
  });

  it('reenvía el correo y traduce el 429 a un envelope de error', () => {
    let res: { status: string; code?: string } | null = null;
    service.reenviar('v-1').subscribe((r) => (res = r));
    const req = http.expectOne('/api/tic-venta/web/v-1/reenviar');
    expect(req.request.method).toBe('POST');
    req.flush(
      { message: 'Esperá un minuto.', records: null, code: 'REENVIO_RECIENTE' },
      { status: 429, statusText: 'Too Many Requests' },
    );
    expect(res!.status).toBe('error');
    expect(res!.code).toBe('REENVIO_RECIENTE');
  });
});
