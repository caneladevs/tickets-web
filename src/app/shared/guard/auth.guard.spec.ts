import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, UrlSegment, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  const logueado = signal(false);
  const auth = { logueado, returnUrl: signal<string | null>(null) };
  const router = {
    createUrlTree: vi.fn((c: string[]) => ({ arbol: c }) as unknown as UrlTree),
    getCurrentNavigation: vi.fn(() => ({
      extractedUrl: { toString: () => '/compra/abc/checkout?paso=2' },
    })),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    auth.returnUrl.set(null);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
  });

  const correr = () =>
    TestBed.runInInjectionContext(() =>
      authGuard({}, [new UrlSegment('compra', {}), new UrlSegment('abc', {})]),
    );

  it('con sesión deja pasar', () => {
    logueado.set(true);
    expect(correr()).toBe(true);
    expect(auth.returnUrl()).toBeNull();
  });

  it('sin sesión guarda la URL completa pedida y manda al login', () => {
    logueado.set(false);
    expect(correr()).toEqual({ arbol: ['/sesion/login'] });
    expect(auth.returnUrl()).toBe('/compra/abc/checkout?paso=2');
  });

  it('sin navegación en curso usa los segmentos', () => {
    logueado.set(false);
    router.getCurrentNavigation.mockReturnValueOnce(null as never);
    correr();
    expect(auth.returnUrl()).toBe('/compra/abc');
  });
});
