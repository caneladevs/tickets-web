import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse, OpcionSelect } from '../../../shared/models/api-response.model';
import { EntradaRecibida } from '../../../shared/models/transferencia.model';
import { ServerService } from '../../../shared/services/server.service';
import {
  ActualizarPerfilDto,
  LocalidadOpcion,
  PerfilCompleto,
  VentaWeb,
} from '../model/perfil.model';

/** Perfil del comprador y sus compras. Todo con sesión (cookies); sin permisos de módulo salvo la compra web. */
@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly server = inject(ServerService);

  perfil(): Observable<ApiResponse<PerfilCompleto>> {
    return this.server.get<PerfilCompleto>('auth/profile', undefined, { silencioso: true });
  }

  actualizarPerfil(dto: ActualizarPerfilDto): Observable<ApiResponse<PerfilCompleto>> {
    return this.server.patch<PerfilCompleto>('auth/profile', dto);
  }

  /** Provincias `{ label, value }`; los `select` de geo solo piden sesión. */
  provincias(): Observable<OpcionSelect<number>[]> {
    return this.server
      .get<OpcionSelect<number>[]>('geo-provincia/select', undefined, { silencioso: true })
      .pipe(map((res) => (res.status === 'success' ? (res.records ?? []) : [])));
  }

  localidades(idProvincia: number): Observable<LocalidadOpcion[]> {
    return this.server
      .get<LocalidadOpcion[]>(
        'geo-localidad/select',
        { id_provincia: idProvincia },
        { silencioso: true },
      )
      .pipe(map((res) => (res.status === 'success' ? (res.records ?? []) : [])));
  }

  misCompras(): Observable<ApiResponse<VentaWeb[]>> {
    return this.server.get<VentaWeb[]>('tic-venta/web/mis-compras');
  }

  /** Entradas que otras personas le transfirieron al comprador (TIC-76). */
  entradasRecibidas(): Observable<ApiResponse<EntradaRecibida[]>> {
    return this.server.get<EntradaRecibida[]>('tic-venta/web/entradas-recibidas', undefined, {
      silencioso: true,
    });
  }

  compra(uuid: string): Observable<ApiResponse<VentaWeb>> {
    return this.server.get<VentaWeb>(`tic-venta/web/${uuid}`);
  }

  reenviarMail(uuid: string): Observable<ApiResponse<null>> {
    return this.server.post<null>(`tic-venta/web/${uuid}/reenviar`, {});
  }

  /** PDF de las entradas; se abre en otra pestaña (la cookie viaja sola, mismo origen). */
  urlPdf(uuid: string): string {
    return `/api/tic-venta/web/${uuid}/pdf`;
  }
}
