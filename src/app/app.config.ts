import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localeEsAr from '@angular/common/locales/es-AR';
import {
  ApplicationConfig,
  LOCALE_ID,
  importProvidersFrom,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { RECAPTCHA_V3_SITE_KEY, RecaptchaV3Module } from 'ng-recaptcha-2';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { DialogService } from 'primeng/dynamicdialog';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { PRIMENG_ES } from './core/locale/primeng-es';
import { AppPreset } from './core/theme/preset';
import { authInterceptor } from './interceptors/auth.interceptor';
import { loaderInterceptor } from './interceptors/loader.interceptor';
import { AuthService } from './shared/services/auth.service';
import { AnalyticsService } from './shared/services/analytics.service';
import { BrandService } from './shared/services/brand.service';

registerLocaleData(localeEsAr);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: 'es-AR' },
    provideHttpClient(withFetch(), withInterceptors([loaderInterceptor, authInterceptor])),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
    providePrimeNG({
      ripple: true,
      translation: PRIMENG_ES,
      theme: {
        preset: AppPreset,
        // La web es solo modo claro.
        options: { darkModeSelector: false, cssLayer: false },
      },
    }),
    MessageService,
    ConfirmationService,
    DialogService,
    // reCAPTCHA v3 (registro, login, recuperación, contacto). El loader de ng-recaptcha-2 no es
    // providedIn root, se provee a nivel app. La site key la puede pisar `assets/config.json`,
    // por eso se lee con una factory (se evalúa en la primera inyección, después del initializer).
    importProvidersFrom(RecaptchaV3Module),
    { provide: RECAPTCHA_V3_SITE_KEY, useFactory: () => environment.recaptchaSiteKey },
    // Antes de la primera navegación: marca y configuración de la instalación, y después la
    // sesión del comprador desde la cookie (`auth/check-session`), así los guards ya saben.
    provideAppInitializer(async () => {
      const brand = inject(BrandService);
      const auth = inject(AuthService);
      await brand.cargar();
      await auth.restaurarSesion();
    }),
  ],
};
