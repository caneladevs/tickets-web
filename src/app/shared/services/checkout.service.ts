import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import {
  BonosLibres,
  CompletarVentaDto,
  OpcionesCheckout,
  PagarVentaDto,
  ResultadoPago,
} from '../models/checkout.model';
import { VentaWeb } from '../models/compra.model';
import { ServerService } from './server.service';

/**
 * Checkout y estados de una compra propia: opciones ofrecidas, completar, pagar, reintentar,
 * entradas en PDF y reenvío del correo. La reserva, el detalle y la cancelación están en
 * `CompraService`.
 */
@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly server = inject(ServerService);
  private readonly http = inject(HttpClient);

  /** Formas de pago con cuotas, envíos y promociones ofrecidos para esta venta. */
  opciones(uuid: string): Observable<ApiResponse<OpcionesCheckout>> {
    return this.server.get<OpcionesCheckout>(`tic-venta/web/${uuid}/opciones`, undefined, {
      silencioso: true,
    });
  }

  /** Bonos numerados: ¿el número está libre en la función? Aviso previo; el guardado vuelve a controlar. */
  numeroBono(
    uuid: string,
    numero: string,
    uuid_seccion: string,
  ): Observable<ApiResponse<{ numero: string; disponible: boolean; en_rango: boolean }>> {
    return this.server.get(
      `tic-venta/web/${uuid}/numero-bono`,
      { numero, uuid_seccion },
      { silencioso: true },
    );
  }

  /** Números de bono que el comprador puede elegir en una sección de su compra. */
  bonosLibres(uuid: string, uuidSeccion: string): Observable<ApiResponse<BonosLibres>> {
    return this.server.get(`tic-venta/web/${uuid}/bonos-libres/${uuidSeccion}`, undefined, {
      silencioso: true,
    });
  }

  /** Guarda lo elegido y devuelve la ficha con los montos recalculados. */
  completar(uuid: string, dto: CompletarVentaDto): Observable<ApiResponse<VentaWeb>> {
    return this.server.patch<VentaWeb>(`tic-venta/web/${uuid}/completar`, dto);
  }

  /** Inicia el pago: con pasarela devuelve `url_checkout`; sin pasarela deja la venta pendiente. */
  pagar(uuid: string, dto: PagarVentaDto = {}): Observable<ApiResponse<ResultadoPago>> {
    return this.server.post<ResultadoPago>(`tic-venta/web/${uuid}/pagar`, dto);
  }

  /** Cierra los pagos abiertos y vuelve la venta a Creada para elegir de nuevo. */
  reintentar(uuid: string): Observable<ApiResponse<ResultadoPago>> {
    return this.server.post<ResultadoPago>(`tic-venta/web/${uuid}/reintentar-pago`, {});
  }

  /** Entradas en PDF (solo con la compra finalizada). */
  pdf(uuid: string): Observable<Blob> {
    return this.http.get(`${environment.url}/tic-venta/web/${uuid}/pdf`, {
      responseType: 'blob',
      withCredentials: true,
    });
  }

  /** Reenvía el correo de la compra; a lo sumo uno por minuto (429 `REENVIO_RECIENTE`). */
  reenviar(uuid: string): Observable<ApiResponse<null>> {
    return this.server.post<null>(`tic-venta/web/${uuid}/reenviar`, {});
  }
}
