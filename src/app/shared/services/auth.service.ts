import { Injectable, computed, signal } from '@angular/core';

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
}

/**
 * Sesión del comprador. Contrato compartido por toda la web: el layout, los guards y la compra
 * leen `usuario()` y `logueado()`; la implementación completa (login, registro, Google,
 * recuperación, refresh y restauración con `auth/check-session`) la hace TIC-61.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly usuario = signal<UsuarioWeb | null>(null);
  readonly logueado = computed(() => this.usuario() !== null);
  /** Ruta a la que volver después de iniciar sesión (la guarda el guard). */
  readonly returnUrl = signal<string | null>(null);

  /** Restaura la sesión desde la cookie (`auth/check-session`). Corre en el app initializer. */
  async restaurarSesion(): Promise<void> {
    // TIC-61
  }

  /** Cierra la sesión en el backend y limpia `usuario`. */
  async logout(): Promise<void> {
    this.usuario.set(null);
  }
}
