import { Injectable, inject } from '@angular/core';
import { ReCaptchaV3Service } from 'ng-recaptcha-2';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/**
 * reCAPTCHA v3 opcional: si `environment.recaptchaSiteKey` está vacía (puede venir de
 * `assets/config.json`), `obtenerToken` resuelve `undefined` y el backend decide si lo exige.
 * Acciones: `registro`, `login`, `recuperar`, `contacto`.
 */
@Injectable({ providedIn: 'root' })
export class RecaptchaService {
  private readonly recaptcha = inject(ReCaptchaV3Service);

  get habilitado(): boolean {
    return !!environment.recaptchaSiteKey;
  }

  async obtenerToken(accion: string): Promise<string | undefined> {
    if (!this.habilitado) return undefined;
    try {
      return await firstValueFrom(this.recaptcha.execute(accion));
    } catch {
      return undefined;
    }
  }
}
