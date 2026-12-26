import { HttpClient } from '@angular/common/http';
import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/** `assets/config.json` (opcional). Permite cambiar marca y despliegue sin recompilar. */
export interface BrandConfig {
  nombre?: string;
  nombreCorto?: string;
  /** Ruta de un logo en imagen; si falta se muestra el nombre en texto. */
  logo?: string | null;
  emailContacto?: string;
  apiUrl?: string;
  recaptchaSiteKey?: string;
  googleAnalytics?: string;
  googleClientId?: string;
  /** Pisa tokens `--tk-*` de `styles.scss` (ej. `{ "tk-primary": "#0F2A44" }`). */
  colores?: Record<string, string>;
  /** Feature flags por instalación. */
  features?: Record<string, boolean>;
}

const CONFIG_POR_DEFECTO = {
  nombre: 'CANELATICKETS',
  nombreCorto: 'Canela Tickets',
  emailContacto: 'info@canelatickets.com.ar',
};

/**
 * Marca y configuración de despliegue en runtime. `cargar()` corre en `provideAppInitializer`
 * antes de la primera navegación, así cualquier `apiUrl` o site key ya está en `environment`
 * cuando sale el primer request.
 */
@Injectable({ providedIn: 'root' })
export class BrandService {
  private readonly http = inject(HttpClient);
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);

  readonly nombre = signal(CONFIG_POR_DEFECTO.nombre);
  readonly nombreCorto = signal(CONFIG_POR_DEFECTO.nombreCorto);
  readonly logo = signal<string | null>(null);
  readonly emailContacto = signal(CONFIG_POR_DEFECTO.emailContacto);
  private features: Record<string, boolean> = {};

  async cargar(): Promise<void> {
    let cfg: BrandConfig = {};
    try {
      cfg = (await firstValueFrom(this.http.get<BrandConfig>('assets/config.json'))) ?? {};
    } catch {
      cfg = {}; // sin config.json se usan los valores de environment.ts
    }

    this.nombre.set(cfg.nombre ?? CONFIG_POR_DEFECTO.nombre);
    this.nombreCorto.set(cfg.nombreCorto ?? cfg.nombre ?? CONFIG_POR_DEFECTO.nombreCorto);
    this.logo.set(cfg.logo ?? null);
    this.emailContacto.set(cfg.emailContacto ?? CONFIG_POR_DEFECTO.emailContacto);
    this.features = cfg.features ?? {};

    const env = environment as Record<string, any>;
    if (cfg.apiUrl) env['url'] = cfg.apiUrl.replace(/\/+$/, '');
    if (cfg.recaptchaSiteKey !== undefined) env['recaptchaSiteKey'] = cfg.recaptchaSiteKey;
    if (cfg.googleAnalytics !== undefined) env['googleAnalytics'] = cfg.googleAnalytics;
    if (cfg.googleClientId !== undefined) env['googleClientId'] = cfg.googleClientId;

    const root = this.document.documentElement;
    Object.entries(cfg.colores ?? {}).forEach(([token, valor]) =>
      root.style.setProperty(`--${token.replace(/^--/, '')}`, valor),
    );
    this.title.setTitle(this.nombre());
  }

  feature(nombre: string): boolean {
    return this.features[nombre] === true;
  }
}
