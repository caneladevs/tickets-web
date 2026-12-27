import { DOCUMENT, Injectable, inject } from '@angular/core';
import { environment } from '../../../../environments/environment';

/** Superficie mínima de Google Identity Services que usa la web. */
interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (respuesta: { credential: string }) => void;
    ux_mode?: 'popup' | 'redirect';
    auto_select?: boolean;
  }): void;
  renderButton(
    contenedor: HTMLElement,
    opciones: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      width?: number;
      locale?: string;
    },
  ): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
  }
}

const SCRIPT_GSI = 'https://accounts.google.com/gsi/client';

/**
 * Botón "Continuar con Google" (Google Identity Services). El script se carga bajo demanda la
 * primera vez que una pantalla lo pide; el identity token (JWT) que devuelve el callback va a
 * `POST auth/login-externo`. Sin `environment.googleClientId` el botón no se muestra.
 */
@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private readonly document = inject(DOCUMENT);
  private script: Promise<GoogleAccountsId | null> | null = null;

  get habilitado(): boolean {
    return !!environment.googleClientId;
  }

  /**
   * Dibuja el botón dentro de `contenedor` y llama `alRecibirToken` con el identity token.
   * Resuelve `false` si Google no está habilitado o el script no cargó (red bloqueada).
   */
  async renderizar(
    contenedor: HTMLElement,
    alRecibirToken: (idToken: string) => void,
    texto: 'signin_with' | 'signup_with' | 'continue_with' = 'continue_with',
  ): Promise<boolean> {
    if (!this.habilitado) return false;
    const gsi = await this.cargar();
    if (!gsi) return false;
    gsi.initialize({
      client_id: environment.googleClientId,
      callback: (r) => alRecibirToken(r.credential),
      ux_mode: 'popup',
    });
    gsi.renderButton(contenedor, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: texto,
      locale: 'es',
      width: Math.min(contenedor.clientWidth || 320, 400),
    });
    return true;
  }

  private cargar(): Promise<GoogleAccountsId | null> {
    this.script ??= new Promise((resolve) => {
      const ya = this.document.defaultView?.google?.accounts?.id;
      if (ya) return resolve(ya);
      const script = this.document.createElement('script');
      script.src = SCRIPT_GSI;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(this.document.defaultView?.google?.accounts?.id ?? null);
      script.onerror = () => resolve(null);
      this.document.head.appendChild(script);
    });
    return this.script;
  }
}
