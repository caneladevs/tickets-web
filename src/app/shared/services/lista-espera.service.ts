import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import {
  AnotarListaEsperaDto,
  AvisoListaEspera,
  ListaEsperaWeb,
} from '../models/lista-espera.model';
import { ServerService } from './server.service';

/**
 * Lista de espera de secciones generales agotadas (TIC-74): anotarse, ver las propias, darse de
 * baja y validar el token del correo de aviso. Todo con sesión (cookies).
 */
@Injectable({ providedIn: 'root' })
export class ListaEsperaService {
  private readonly server = inject(ServerService);
  private readonly endpoint = 'tic-lista-espera/web';

  /** 400 SECCION_CON_CUPO si todavía hay lugares; 409 si ya está anotado o la lista está completa. */
  anotar(dto: AnotarListaEsperaDto): Observable<ApiResponse<ListaEsperaWeb>> {
    return this.server.post<ListaEsperaWeb>(this.endpoint, dto);
  }

  /** Las anotaciones del comprador (en espera y avisadas primero). */
  mias(): Observable<ApiResponse<ListaEsperaWeb[]>> {
    return this.server.get<ListaEsperaWeb[]>(`${this.endpoint}/mias`, undefined, {
      silencioso: true,
    });
  }

  baja(uuid: string): Observable<ApiResponse<null>> {
    return this.server.delete<null>(`${this.endpoint}/${uuid}`);
  }

  /** 404 si el token no existe o es de otra cuenta. */
  porToken(token: string): Observable<ApiResponse<AvisoListaEspera>> {
    return this.server.get<AvisoListaEspera>(`${this.endpoint}/token/${token}`, undefined, {
      silencioso: true,
    });
  }
}
