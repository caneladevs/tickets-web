import { inject } from '@angular/core';
import { CanMatchFn, Route, Router, UrlSegment } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Protege las rutas que exigen sesión (compra, perfil). La sesión ya está restaurada por el
 * initializer (`auth/check-session`). Sin sesión guarda la URL pedida (con query) en `returnUrl`
 * y manda al login; después de ingresar se vuelve ahí (la compra en curso sigue viva en el backend).
 */
export const authGuard: CanMatchFn = (_route: Route, segments: UrlSegment[]) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.logueado()) return true;
  const pedida = router.getCurrentNavigation()?.extractedUrl?.toString();
  auth.returnUrl.set(pedida || '/' + segments.map((s) => s.path).join('/'));
  return router.createUrlTree(['/sesion/login']);
};
