import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, firstValueFrom, of, tap } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { DatosLoginWeb, EstadoSesion, PerfilApi, RegistroDto } from '../models/sesion.model';
import { ServerService } from './server.service';

/** Cuenta del comprador logueado, como la devuelve `auth/check-session` / `auth/profile`. */
export interface UsuarioWeb {
  uuid: string;
  email: string;
  nombre: string | null;
  apellido: string | null;
  documento: string | null;
  celular: string | null;
  /** `false` si falta documento (cuenta creada desde Google): la web pide completar el perfil antes del checkout. */
  perfilCompleto: boolean;
  /** `false` hasta validar el código enviado por email: solo puede pedir y verificar el código. */
  emailVerificado: boolean;
}

/** Código del envelope cuando el backend exige verificar el email antes de operar. */
export const CODE_EMAIL_NO_VERIFICADO = 'EMAIL_NO_VERIFICADO';

/**
 * Sesión del comprador. La sesión real vive en cookies httpOnly: acá solo se cachea quién es
 * (`usuario`) para el layout, los guards y la compra. Toda llamada pasa por `ServerService`
 * (envelope con `status` derivado del HTTP; nunca hay header Authorization).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly server = inject(ServerService);
  private readonly router = inject(Router);

  readonly usuario = signal<UsuarioWeb | null>(null);
  readonly logueado = computed(() => this.usuario() !== null);
  /** `null` mientras no se resolvió `restaurarSesion()`. */
  readonly resuelta = signal(false);
  /** Ruta a la que volver después de iniciar sesión (la guarda el guard o el interceptor). */
  readonly returnUrl = signal<string | null>(null);

  readonly nombreUsuario = computed(() => {
    const u = this.usuario();
    if (!u) return '';
    return [u.nombre, u.apellido].filter(Boolean).join(' ') || u.email;
  });

  /**
   * Restaura la sesión desde la cookie (`auth/check-session`, nunca 401). Si la cookie de sesión
   * venció pero la de refresh no, renueva una vez. Corre en el app initializer y siempre resuelve.
   */
  async restaurarSesion(): Promise<void> {
    try {
      const sesion = await firstValueFrom(
        this.server.get<EstadoSesion>('auth/check-session', undefined, { silencioso: true }),
      );
      const activa =
        (sesion.status === 'success' && !!sesion.records?.isAuthenticated) ||
        (sesion.status === 'success' && !!sesion.records?.hasToken && (await this.renovar()));
      if (!activa) {
        this.cerrarSesionLocal();
        return;
      }
      await this.cargarPerfil();
    } catch {
      this.cerrarSesionLocal();
    } finally {
      this.resuelta.set(true);
    }
  }

  /** `POST auth/login-web`. Con éxito deja `usuario` cargado (perfil completo en segundo plano). */
  login(
    email: string,
    pass: string,
    recaptchaToken?: string,
  ): Observable<ApiResponse<DatosLoginWeb>> {
    const body: Record<string, unknown> = { email: email.trim().toLowerCase(), pass };
    if (recaptchaToken) body['recaptchaToken'] = recaptchaToken;
    return this.server
      .post<DatosLoginWeb>('auth/login-web', body)
      .pipe(tap((res) => this.aplicarLogin(res)));
  }

  /** `POST auth/login-externo` con el identity token de Google Identity Services. */
  loginGoogle(idToken: string, recaptchaToken?: string): Observable<ApiResponse<DatosLoginWeb>> {
    const body: Record<string, unknown> = { proveedor: 'google', token: idToken };
    if (recaptchaToken) body['recaptchaToken'] = recaptchaToken;
    return this.server
      .post<DatosLoginWeb>('auth/login-externo', body)
      .pipe(tap((res) => this.aplicarLogin(res)));
  }

  /**
   * `POST auth/registro`. No inicia sesión: el backend responde el mismo mensaje exista o no el
   * email (ya manda el código de verificación). La vista loguea después con las credenciales.
   */
  registro(dto: RegistroDto): Observable<ApiResponse<null>> {
    return this.server.post<null>('auth/registro', {
      ...dto,
      email: dto.email.trim().toLowerCase(),
    });
  }

  /** Reenvía el código al email del usuario logueado (respeta la espera entre envíos). */
  enviarCodigoEmail(): Observable<ApiResponse<null>> {
    return this.server.post<null>('auth/enviar-codigo-email', {});
  }

  /** Valida el código; con éxito marca el email como verificado en `usuario`. */
  verificarEmail(codigo: string): Observable<ApiResponse<null>> {
    return this.server.post<null>('auth/verificar-email', { codigo }).pipe(
      tap((res) => {
        if (res.status !== 'success') return;
        const u = this.usuario();
        if (u) this.usuario.set({ ...u, emailVerificado: true });
      }),
    );
  }

  /** Recuperación: envía el código (misma respuesta exista o no el email). */
  recuperarClave(email: string, recaptchaToken?: string): Observable<ApiResponse<null>> {
    const body: Record<string, unknown> = { email: email.trim().toLowerCase() };
    if (recaptchaToken) body['recaptchaToken'] = recaptchaToken;
    return this.server.post<null>('auth/forgot-pass', body);
  }

  /** Recuperación: valida el código y devuelve el token corto para `cambiarClave`. */
  validarCodigo(
    email: string,
    codigo: string,
    recaptchaToken?: string,
  ): Observable<ApiResponse<{ token: string }>> {
    const body: Record<string, unknown> = {
      email: email.trim().toLowerCase(),
      verification_code: codigo,
    };
    if (recaptchaToken) body['recaptchaToken'] = recaptchaToken;
    return this.server.post<{ token: string }>('auth/validate-code', body);
  }

  /** Recuperación: nueva contraseña con el token de `validarCodigo`. */
  cambiarClave(token: string, pass: string): Observable<ApiResponse<null>> {
    return this.server.post<null>('auth/change-pass', { token, pass });
  }

  /** Cambio de contraseña con sesión (perfil). */
  cambiarClaveUsuario(passActual: string, pass: string): Observable<ApiResponse<null>> {
    return this.server.post<null>('auth/change-pass-user', { pass_actual: passActual, pass });
  }

  /** Vuelve a leer `auth/profile` (después de completar el perfil o verificar el email). */
  async cargarPerfil(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.server.get<PerfilApi>('auth/profile', undefined, { silencioso: true }),
      );
      if (res.status === 'success' && res.records) this.usuario.set(aUsuarioWeb(res.records));
    } catch {
      // sin perfil no hay sesión usable
      this.cerrarSesionLocal();
    }
  }

  /** Cierra la sesión en el backend (expira cookies) y limpia `usuario`; nunca falla. */
  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.server.post('auth/logout', {}).pipe(catchError(() => of(null))));
    } finally {
      this.cerrarSesionLocal();
    }
  }

  cerrarSesionLocal(): void {
    this.usuario.set(null);
  }

  /**
   * Sesión vencida sin refresh posible (la llama el interceptor): limpia el estado, guarda adónde
   * volver y manda al login. La compra en curso vive en el backend por uuid, así que alcanza con
   * volver a la misma URL después de ingresar.
   */
  sesionExpirada(): void {
    const estaba = this.logueado();
    this.cerrarSesionLocal();
    if (!estaba) return;
    this.returnUrl.set(rutaSegura(this.router.url));
    void this.router.navigate(['/sesion/login'], { queryParams: { expirada: 1 } });
  }

  /** Adónde ir después de ingresar: `returnUrl` si es una ruta interna, si no la home. */
  rutaDespuesDeLogin(): string {
    const destino = rutaSegura(this.returnUrl());
    this.returnUrl.set(null);
    return destino;
  }

  /** Mensaje de error legible de una respuesta o de un `HttpErrorResponse`. */
  mensajeError(error: unknown, porDefecto: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string')
      return error.error.message;
    if (error && typeof error === 'object' && typeof (error as ApiResponse).message === 'string')
      return (error as ApiResponse).message;
    return porDefecto;
  }

  private aplicarLogin(res: ApiResponse<DatosLoginWeb>): void {
    if (res.status !== 'success' || !res.records?.usuario) return;
    const { usuario, emailVerificado } = res.records;
    // Lo mínimo para que el layout reaccione ya; el perfil completo llega en segundo plano.
    this.usuario.set({
      uuid: usuario.uuid,
      email: usuario.email,
      nombre: null,
      apellido: null,
      documento: null,
      celular: null,
      perfilCompleto: false,
      emailVerificado,
    });
    void this.cargarPerfil();
  }

  private renovar(): Promise<boolean> {
    return firstValueFrom(this.server.get('auth/refresh-token', undefined, { silencioso: true }))
      .then((res) => res.status === 'success')
      .catch(() => false);
  }
}

/** Aplana el perfil de la API (usuario + persona física) a lo que usa la web. */
export function aUsuarioWeb(p: PerfilApi): UsuarioWeb {
  const fisica = p.persona?.personaFisica ?? null;
  const documento = fisica?.documento ?? null;
  return {
    uuid: p.uuid,
    email: p.email,
    nombre: fisica?.nombre ?? null,
    apellido: fisica?.apellido ?? null,
    documento,
    celular: p.celular ?? p.persona?.telefono ?? null,
    perfilCompleto: !!documento && !!fisica?.nombre && !!fisica?.apellido,
    emailVerificado: !!p.email_verificado_at,
  };
}

/** Solo rutas internas, sin esquema ni `//` (evita open redirects) y nunca de vuelta a /sesion. */
export function rutaSegura(url: string | null | undefined): string {
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\')) return '/home';
  if (url.startsWith('/sesion')) return '/home';
  return url;
}
