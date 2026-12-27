import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../shared/services/auth.service';
import { authInterceptor } from './auth.interceptor';

const NO_AUTORIZADO = { status: 401, statusText: 'Unauthorized' };

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const auth = { sesionExpirada: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  it('ante un 401 renueva la sesión y reintenta el request', () => {
    let respuesta: unknown;
    http.get('/api/tic-venta/web/activa').subscribe((r) => (respuesta = r));

    backend.expectOne('/api/tic-venta/web/activa').flush(null, NO_AUTORIZADO);
    backend.expectOne('/api/auth/refresh-token').flush({ records: {} });
    backend.expectOne('/api/tic-venta/web/activa').flush({ records: null });

    expect(respuesta).toEqual({ records: null });
    expect(auth.sesionExpirada).not.toHaveBeenCalled();
    backend.verify();
  });

  it('si el refresh responde 401 no reintenta y expira la sesión', () => {
    let error: unknown;
    http.get('/api/tic-venta/web/activa').subscribe({ error: (e) => (error = e) });

    backend.expectOne('/api/tic-venta/web/activa').flush(null, NO_AUTORIZADO);
    backend.expectOne('/api/auth/refresh-token').flush({ records: 401 }, NO_AUTORIZADO);

    expect((error as HttpErrorResponse).status).toBe(401);
    expect(auth.sesionExpirada).toHaveBeenCalledTimes(1);
    backend.verify();
  });

  it('varios 401 a la vez comparten un solo refresh', () => {
    http.get('/api/a').subscribe();
    http.get('/api/b').subscribe();
    backend.expectOne('/api/a').flush(null, NO_AUTORIZADO);
    backend.expectOne('/api/b').flush(null, NO_AUTORIZADO);
    backend.expectOne('/api/auth/refresh-token').flush({ records: {} });
    backend.expectOne('/api/a').flush({ records: 1 });
    backend.expectOne('/api/b').flush({ records: 2 });
    backend.verify();
  });

  it('un 401 del login es la respuesta final: sin refresh', () => {
    let error: unknown;
    http.post('/api/auth/login-web', {}).subscribe({ error: (e) => (error = e) });
    backend.expectOne('/api/auth/login-web').flush({ records: 401 }, NO_AUTORIZADO);
    expect((error as HttpErrorResponse).status).toBe(401);
    expect(auth.sesionExpirada).not.toHaveBeenCalled();
    backend.verify();
  });

  it('un error que no es 401 en el reintento no cierra la sesión', () => {
    let error: unknown;
    http.get('/api/a').subscribe({ error: (e) => (error = e) });
    backend.expectOne('/api/a').flush(null, NO_AUTORIZADO);
    backend.expectOne('/api/auth/refresh-token').flush({ records: {} });
    backend.expectOne('/api/a').flush(null, { status: 403, statusText: 'Forbidden' });
    expect((error as HttpErrorResponse).status).toBe(403);
    expect(auth.sesionExpirada).not.toHaveBeenCalled();
    backend.verify();
  });
});
