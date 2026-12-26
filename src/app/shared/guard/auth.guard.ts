import { CanMatchFn } from '@angular/router';

/**
 * Protege las rutas que exigen sesión (compra, perfil).
 *
 * TODO F7: consultar `AuthService` (sesión restaurada con `auth/check-session` en el
 * initializer) y redirigir a `/sesion/login` con `returnUrl` cuando no haya sesión. Por ahora
 * deja pasar para poder navegar los placeholders.
 */
export const authGuard: CanMatchFn = () => true;
