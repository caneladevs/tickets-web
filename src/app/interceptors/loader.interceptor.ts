import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoaderService } from '../shared/services/loader.service';

/** `http.get(url, { context: new HttpContext().set(SIN_LOADER, true) })` para requests silenciosos. */
export const SIN_LOADER = new HttpContextToken<boolean>(() => false);

/** Suma un request al contador de `LoaderService` y lo resta al terminar (ok o error). */
export const loaderInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SIN_LOADER)) return next(req);
  const loader = inject(LoaderService);
  loader.mostrar();
  return next(req).pipe(finalize(() => loader.ocultar()));
};
