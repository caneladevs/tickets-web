import { HttpClient, HttpContext, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, OperatorFunction, catchError, map, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SIN_LOADER } from '../../interceptors/loader.interceptor';
import { ApiResponse, EnvelopeApi } from '../models/api-response.model';

/** `silencioso`: sin el overlay global, para lo que se pide solo o en medio de otra tarea (chat). */
export interface OpcionesPedido {
  silencioso?: boolean;
}

/**
 * Única puerta HTTP hacia la API. Todas las URLs son relativas al prefijo `environment.url` (`/api`).
 * La sesión viaja en cookies httpOnly (`withCredentials: true`); nunca hay header Authorization.
 *
 * La API responde con el envelope `{ message, records, code?, datos? }`, sin `status`: éxito o error
 * se leen del código HTTP. Acá se agrega `status` a partir de ese código (2xx es `'success'`) y los
 * errores con envelope se reconvierten en un valor con `status: 'error'`, para que quien llama
 * decida por `res.status`. Los errores sin envelope (red, 5xx de un proxy, 401 y 403 de los guards)
 * siguen llegando como `HttpErrorResponse`.
 */
@Injectable({ providedIn: 'root' })
export class ServerService {
  private readonly http = inject(HttpClient);

  private envelope<T>(): OperatorFunction<EnvelopeApi<T>, ApiResponse<T>> {
    return (origen) =>
      origen.pipe(
        map((cuerpo): ApiResponse<T> => ({ ...cuerpo, status: 'success' })),
        catchError((error: unknown) => {
          const cuerpo = error instanceof HttpErrorResponse ? error.error : null;
          return esEnvelope<T>(cuerpo)
            ? of<ApiResponse<T>>({ ...cuerpo, status: 'error' })
            : throwError(() => error);
        }),
      );
  }

  private url(path: string): string {
    return `${environment.url}/${path.replace(/^\/+/, '')}`;
  }

  private params(valores?: Record<string, any>): HttpParams | undefined {
    if (!valores) return undefined;
    let params = new HttpParams();
    Object.entries(valores).forEach(([clave, valor]) => {
      if (valor === null || valor === undefined) return;
      params = params.set(clave, typeof valor === 'object' ? JSON.stringify(valor) : String(valor));
    });
    return params;
  }

  private contexto({ silencioso = false }: OpcionesPedido): HttpContext {
    return new HttpContext().set(SIN_LOADER, silencioso);
  }

  get<T = any>(
    url: string,
    params?: Record<string, any>,
    opciones: OpcionesPedido = {},
  ): Observable<ApiResponse<T>> {
    return this.http
      .get<EnvelopeApi<T>>(this.url(url), {
        params: this.params(params),
        withCredentials: true,
        context: this.contexto(opciones),
      })
      .pipe(this.envelope<T>());
  }

  post<T = any>(url: string, body: any, opciones: OpcionesPedido = {}): Observable<ApiResponse<T>> {
    return this.http
      .post<EnvelopeApi<T>>(this.url(url), body, {
        withCredentials: true,
        context: this.contexto(opciones),
      })
      .pipe(this.envelope<T>());
  }

  /** Sin `Content-Type`: el navegador arma el boundary del multipart. */
  postMultipart<T = any>(url: string, formData: FormData): Observable<ApiResponse<T>> {
    return this.http
      .post<EnvelopeApi<T>>(this.url(url), formData, { withCredentials: true })
      .pipe(this.envelope<T>());
  }

  patch<T = any>(url: string, body: any): Observable<ApiResponse<T>> {
    return this.http
      .patch<EnvelopeApi<T>>(this.url(url), body, { withCredentials: true })
      .pipe(this.envelope<T>());
  }

  put<T = any>(url: string, body: any): Observable<ApiResponse<T>> {
    return this.http
      .put<EnvelopeApi<T>>(this.url(url), body, { withCredentials: true })
      .pipe(this.envelope<T>());
  }

  delete<T = any>(url: string, body?: any): Observable<ApiResponse<T>> {
    return this.http
      .delete<EnvelopeApi<T>>(this.url(url), { body, withCredentials: true })
      .pipe(this.envelope<T>());
  }
}

/** Un error con el envelope de la API trae `records` (el código); el cuerpo por defecto de Nest no. */
function esEnvelope<T>(cuerpo: unknown): cuerpo is EnvelopeApi<T> {
  return !!cuerpo && typeof cuerpo === 'object' && 'records' in cuerpo;
}
