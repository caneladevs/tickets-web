import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import { MapaSeccionPublico, ReservaDto, VentaReservada, VentaWeb } from '../models/compra.model';
import { ServerService } from './server.service';

/**
 * Compra del comprador logueado: reserva, compra en curso, detalle, cancelación y el mapa
 * público de una sección. El checkout, los estados y "mis compras" suman sus llamadas acá.
 */
@Injectable({ providedIn: 'root' })
export class CompraService {
  private readonly server = inject(ServerService);

  /** Mapa de butacas de una sección en una función, con el estado efectivo de cada una. */
  mapaSeccion(
    uuidFuncion: string,
    uuidSeccion: string,
    opciones: { actualizado?: boolean } = {},
  ): Observable<ApiResponse<MapaSeccionPublico>> {
    return this.server.get<MapaSeccionPublico>(
      `publico/funcion/${uuidFuncion}/seccion/${uuidSeccion}/ubicaciones`,
      opciones.actualizado ? { actualizado: '1' } : undefined,
      { silencioso: true },
    );
  }

  /**
   * Reserva entradas (venta Creada, vence a los 20 minutos). Errores de negocio con `status`
   * `'error'` y `code`: `VENTA_EN_CURSO` (uuid de la compra en curso en `datos.uuid`),
   * `UBICACION_OCUPADA`, `SIN_DISPONIBILIDAD`.
   */
  reservar(dto: ReservaDto): Observable<ApiResponse<VentaReservada>> {
    return this.server.post<VentaReservada>('tic-venta/web', dto);
  }

  /** La compra en curso del comprador, o null. */
  activa(): Observable<ApiResponse<VentaWeb | null>> {
    return this.server.get<VentaWeb | null>('tic-venta/web/activa', undefined, {
      silencioso: true,
    });
  }

  /** Detalle de una compra propia (404 si no existe o es de otro). */
  detalle(uuid: string): Observable<ApiResponse<VentaWeb>> {
    return this.server.get<VentaWeb>(`tic-venta/web/${uuid}`, undefined, { silencioso: true });
  }

  /** Compras finalizadas o pendientes, de la más reciente a la más vieja. */
  misCompras(): Observable<ApiResponse<VentaWeb[]>> {
    return this.server.get<VentaWeb[]>('tic-venta/web/mis-compras', undefined, {
      silencioso: true,
    });
  }

  /** Cancela la compra en curso y libera las entradas. */
  cancelar(uuid: string): Observable<ApiResponse<VentaWeb | null>> {
    return this.server.post<VentaWeb | null>(`tic-venta/web/${uuid}/cancelar`, {});
  }
}
