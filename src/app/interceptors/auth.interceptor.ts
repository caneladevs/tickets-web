import {
  HttpClient,
  HttpContext,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, finalize, share, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { EnvelopeApi } from '../shared/models/api-response.model';
import { AuthService } from '../shared/services/auth.service';
import { SIN_LOADER } from './loader.interceptor';

/** Endpoints de sesión: un 401 acá es la respuesta final, no hay que intentar refrescar. */
const SIN_REFRESH = [
  'auth/login-web',
  'auth/login-externo',
  'auth/registro',
  'auth/refresh-token',
  'auth/logout',
  'auth/check-session',
  'auth/forgot-pass',
  'auth/validate-code',
  'auth/change-pass',
];

/** Un solo refresh en vuelo aunque fallen varios requests a la vez. */
let refreshEnCurso$: Observable<unknown> | null = null;

function esApi(url: string): boolean {
  return url.startsWith(`${environment.url}/`) || url === environment.url;
}

function rutaRelativa(url: string): string {
  return url.slice(environment.url.length + 1).split('?')[0];
}

/**
 * Manda cookies en todo request a `/api`. Ante un 401 intenta `GET auth/refresh-token` una vez y
 * reintenta el request original; si el refresh falla (o el reintento vuelve a dar 401) cierra la
 * sesión local y manda al login guardando la URL actual para retomar la compra. Cualquier otro
 * error del reintento (403, 500, red) llega a quien hizo el request sin tocar la sesión.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!esApi(req.url)) return next(req);

  const auth = inject(AuthService);
  const http = inject(HttpClient);
  const request = req.withCredentials ? req : req.clone({ withCredentials: true });
  const ruta = rutaRelativa(req.url);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (!es401(error) || SIN_REFRESH.some((r) => ruta === r)) return throwError(() => error);

      return refrescar(http).pipe(
        catchError(() => {
          auth.sesionExpirada();
          return throwError(() => error);
        }),
        switchMap(() =>
          next(request as HttpRequest<unknown>).pipe(
            catchError((errorReintento: unknown) => {
              if (es401(errorReintento)) auth.sesionExpirada();
              return throwError(() => errorReintento);
            }),
          ),
        ),
      );
    }),
  );
};

function es401(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 401;
}

/** Si el refresh no sirve (venció, rotó o no hay cookie) la API responde 401 y el observable falla. */
function refrescar(http: HttpClient): Observable<unknown> {
  if (!refreshEnCurso$) {
    refreshEnCurso$ = http
      .get<EnvelopeApi>(`${environment.url}/auth/refresh-token`, {
        withCredentials: true,
        context: new HttpContext().set(SIN_LOADER, true),
      })
      .pipe(
        finalize(() => (refreshEnCurso$ = null)),
        share(),
      );
  }
  return refreshEnCurso$;
}
