import { DOCUMENT, Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../../environments/environment';

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/**
 * Google Analytics 4. Carga `gtag.js` bajo demanda solo si `environment.googleAnalytics` trae un
 * id (lo puede pisar `assets/config.json`); sin id, todos los métodos son inocuos. `iniciar()`
 * corre en el app initializer y manda un `page_view` por cada `NavigationEnd` (SPA: `send_page_view`
 * en false al configurar). Los eventos del embudo los llaman las vistas de evento y compra.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private iniciado = false;

  get habilitado(): boolean {
    return !!environment.googleAnalytics;
  }

  /** Carga la librería y engancha las vistas de página. Idempotente. */
  iniciar(): void {
    if (this.iniciado || !this.habilitado) return;
    this.iniciado = true;
    const id = environment.googleAnalytics;
    const win = this.document.defaultView as Window | null;
    if (!win) return;
    win.dataLayer = win.dataLayer ?? [];
    win.gtag =
      win.gtag ??
      function gtag() {
        // eslint-disable-next-line prefer-rest-params
        win.dataLayer?.push(arguments);
      };
    const script = this.document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    this.document.head.appendChild(script);
    win.gtag('js', new Date());
    win.gtag('config', id, { send_page_view: false });

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.pageview(e.urlAfterRedirects));
  }

  pageview(ruta: string): void {
    this.enviar('page_view', {
      page_path: ruta,
      page_location: `${this.document.location?.origin ?? ''}${ruta}`,
      page_title: this.document.title,
    });
  }

  // ------------------------------------------------------------- embudo de compra

  /** El visitante abre la ficha de un evento. */
  verEvento(enlace: string): void {
    this.enviar('ver_evento', { enlace });
  }

  /** Eligió sus ubicaciones (o la cantidad) en una función. */
  seleccionarUbicaciones(uuidFuncion: string, cantidad: number): void {
    this.enviar('seleccionar_ubicaciones', { uuid_funcion: uuidFuncion, cantidad });
  }

  /** Entró al checkout con una venta creada. */
  iniciarCheckout(uuidVenta: string): void {
    this.enviar('begin_checkout', { uuid_venta: uuidVenta });
  }

  /** La compra quedó finalizada (pago aprobado). */
  compraFinalizada(uuidVenta: string, total: number): void {
    this.enviar('purchase', { transaction_id: uuidVenta, value: total, currency: 'ARS' });
  }

  /** Evento genérico; no hace nada si Analytics no está habilitado. */
  enviar(nombre: string, parametros: Record<string, unknown> = {}): void {
    if (!this.habilitado) return;
    const win = this.document.defaultView as Window | null;
    win?.gtag?.('event', nombre, parametros);
  }
}
