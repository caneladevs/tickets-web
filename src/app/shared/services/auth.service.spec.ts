import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { AuthService, aUsuarioWeb, rutaSegura } from './auth.service';
import { ServerService } from './server.service';

/** `ServerService` falso: `get` y `post` responden lo que diga el mapa por URL. */
function servidor(respuestas: Record<string, Partial<ApiResponse>>) {
  return {
    get: vi.fn((url: string): Observable<Partial<ApiResponse>> =>
      of(respuestas[url] ?? { status: 'error', records: 404, message: 'No encontrado' }),
    ),
    post: vi.fn((url: string): Observable<Partial<ApiResponse>> =>
      of(respuestas[url] ?? { status: 'error', records: 404, message: 'No encontrado' }),
    ),
  };
}

const router = { url: '/compra/abc/checkout', navigate: vi.fn(() => Promise.resolve(true)) };

function crearAuth(server: ReturnType<typeof servidor>): AuthService {
  TestBed.configureTestingModule({
    providers: [
      { provide: ServerService, useValue: server },
      { provide: Router, useValue: router },
    ],
  });
  return TestBed.inject(AuthService);
}

const PERFIL: Partial<ApiResponse> = {
  status: 'success',
  records: {
    id: 7,
    uuid: 'u-7',
    email: 'ana@correo.com',
    celular: '2994001122',
    email_verificado_at: '2026-12-01T00:00:00.000Z',
    persona: { personaFisica: { nombre: 'Ana', apellido: 'Pérez', documento: '30111222' } },
  },
};

describe('AuthService.restaurarSesion', () => {
  beforeEach(() => vi.clearAllMocks());

  it('con la cookie vigente carga el perfil y queda logueado', async () => {
    const server = servidor({
      'auth/check-session': {
        status: 'success',
        records: { isAuthenticated: true, hasToken: true },
      },
      'auth/profile': PERFIL,
    });
    const auth = crearAuth(server);
    await auth.restaurarSesion();
    expect(auth.logueado()).toBe(true);
    expect(auth.usuario()?.nombre).toBe('Ana');
    expect(auth.usuario()?.perfilCompleto).toBe(true);
    expect(auth.nombreUsuario()).toBe('Ana Pérez');
    expect(auth.resuelta()).toBe(true);
    expect(server.get).not.toHaveBeenCalledWith('auth/refresh-token', undefined, expect.anything());
  });

  it('con la sesión vencida pero refresh vigente renueva una vez', async () => {
    const server = servidor({
      'auth/check-session': {
        status: 'success',
        records: { isAuthenticated: false, hasToken: true },
      },
      'auth/refresh-token': { status: 'success', records: {} },
      'auth/profile': PERFIL,
    });
    const auth = crearAuth(server);
    await auth.restaurarSesion();
    expect(auth.logueado()).toBe(true);
    expect(server.get).toHaveBeenCalledWith('auth/refresh-token', undefined, { silencioso: true });
  });

  it('sin cookie queda sin sesión y resuelta', async () => {
    const server = servidor({
      'auth/check-session': {
        status: 'success',
        records: { isAuthenticated: false, hasToken: false },
      },
    });
    const auth = crearAuth(server);
    await auth.restaurarSesion();
    expect(auth.logueado()).toBe(false);
    expect(auth.resuelta()).toBe(true);
    expect(server.get).not.toHaveBeenCalledWith('auth/refresh-token', undefined, expect.anything());
  });
});

describe('AuthService.login / logout', () => {
  beforeEach(() => vi.clearAllMocks());

  it('login-web deja el usuario mínimo y pide el perfil', async () => {
    const server = servidor({
      'auth/login-web': {
        status: 'success',
        records: {
          usuario: { id: 7, uuid: 'u-7', email: 'ana@correo.com' },
          emailVerificado: false,
        },
      },
      'auth/profile': PERFIL,
    });
    const auth = crearAuth(server);
    let res: Partial<ApiResponse> | undefined;
    auth.login(' Ana@Correo.com ', 'secreta123', 'tok').subscribe((r) => (res = r));
    expect(res?.status).toBe('success');
    expect(server.post).toHaveBeenCalledWith('auth/login-web', {
      email: 'ana@correo.com',
      pass: 'secreta123',
      recaptchaToken: 'tok',
    });
    expect(auth.logueado()).toBe(true);
    await Promise.resolve();
    expect(server.get).toHaveBeenCalledWith('auth/profile', undefined, { silencioso: true });
  });

  it('un login fallido no toca la sesión', () => {
    const server = servidor({
      'auth/login-web': {
        status: 'error',
        records: 400,
        message: 'Usuario o contraseña incorrectos',
      },
    });
    const auth = crearAuth(server);
    auth.login('ana@correo.com', 'mala').subscribe();
    expect(auth.logueado()).toBe(false);
  });

  it('logout avisa al backend y limpia el usuario', async () => {
    const server = servidor({ 'auth/logout': { status: 'success', records: null } });
    const auth = crearAuth(server);
    auth.usuario.set(aUsuarioWeb(PERFIL.records));
    await auth.logout();
    expect(server.post).toHaveBeenCalledWith('auth/logout', {});
    expect(auth.logueado()).toBe(false);
  });

  it('sesionExpirada guarda la URL actual y manda al login solo si había sesión', () => {
    const auth = crearAuth(servidor({}));
    auth.sesionExpirada();
    expect(router.navigate).not.toHaveBeenCalled();

    auth.usuario.set(aUsuarioWeb(PERFIL.records));
    auth.sesionExpirada();
    expect(auth.logueado()).toBe(false);
    expect(auth.returnUrl()).toBe('/compra/abc/checkout');
    expect(router.navigate).toHaveBeenCalledWith(['/sesion/login'], {
      queryParams: { expirada: 1 },
    });
    expect(auth.rutaDespuesDeLogin()).toBe('/compra/abc/checkout');
    expect(auth.returnUrl()).toBeNull();
  });
});

describe('helpers', () => {
  it('aUsuarioWeb marca perfil incompleto sin documento (cuenta de Google)', () => {
    const u = aUsuarioWeb({ id: 1, uuid: 'u', email: 'g@correo.com', persona: null });
    expect(u.perfilCompleto).toBe(false);
    expect(u.emailVerificado).toBe(false);
    expect(u.celular).toBeNull();
  });

  it('rutaSegura rechaza externas, // y /sesion', () => {
    expect(rutaSegura('/compra/x')).toBe('/compra/x');
    expect(rutaSegura('https://otro.com')).toBe('/home');
    expect(rutaSegura('//otro.com')).toBe('/home');
    expect(rutaSegura('/sesion/login')).toBe('/home');
    expect(rutaSegura(null)).toBe('/home');
  });
});
