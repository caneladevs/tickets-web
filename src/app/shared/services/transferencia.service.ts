import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import {
  CrearTransferenciaDto,
  LandingTransferencia,
  MisTransferencias,
  TransferenciaAceptada,
  TransferenciaWeb,
} from '../models/transferencia.model';
import { ServerService } from './server.service';

/**
 * Transferencia de entradas entre cuentas (TIC-76): el titular la ofrece a un email, el
 * destinatario la acepta o rechaza con el token del correo, el origen puede cancelar la pendiente.
 * Todo con sesión (cookies) salvo la landing del token, que es pública.
 */
@Injectable({ providedIn: 'root' })
export class TransferenciaService {
  private readonly server = inject(ServerService);
  private readonly endpoint = 'tic-transferencia/web';

  /** 409 con el motivo si la entrada no se puede transferir o ya tiene una pendiente. */
  crear(dto: CrearTransferenciaDto): Observable<ApiResponse<TransferenciaWeb>> {
    return this.server.post<TransferenciaWeb>(this.endpoint, dto);
  }

  /** Enviadas y recibidas por el comprador logueado. */
  mis(): Observable<ApiResponse<MisTransferencias>> {
    return this.server.get<MisTransferencias>(`${this.endpoint}/mis`, undefined, {
      silencioso: true,
    });
  }

  /** Landing pública del link del correo; 400/404 si el token no existe. */
  porToken(token: string): Observable<ApiResponse<LandingTransferencia>> {
    return this.server.get<LandingTransferencia>(`${this.endpoint}/${token}`, undefined, {
      silencioso: true,
    });
  }

  aceptar(token: string): Observable<ApiResponse<TransferenciaAceptada>> {
    return this.server.post<TransferenciaAceptada>(`${this.endpoint}/${token}/aceptar`, {});
  }

  rechazar(token: string): Observable<ApiResponse<{ uuid: string }>> {
    return this.server.post<{ uuid: string }>(`${this.endpoint}/${token}/rechazar`, {});
  }

  /** Solo el origen y solo mientras está Pendiente. */
  cancelar(uuid: string): Observable<ApiResponse<{ uuid: string }>> {
    return this.server.post<{ uuid: string }>(`${this.endpoint}/${uuid}/cancelar`, {});
  }

  /** PDF de una entrada recibida; se abre en otra pestaña (la cookie viaja sola, mismo origen). */
  urlPdfEntrada(uuidEntrada: string): string {
    return `/api/${this.endpoint}/entrada/${uuidEntrada}/pdf`;
  }
}
