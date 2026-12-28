import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api-response.model';
import {
  EventoAnterior,
  EventoHome,
  EventoPublico,
  PromocionPublica,
  SeccionPublica,
  StatsPublicas,
} from '../models/publico.model';
import { ServerService } from './server.service';

/** Lecturas públicas de la web (`GET publico/*`), sin sesión. Las pantallas muestran sus propios skeletons. */
@Injectable({ providedIn: 'root' })
export class PublicoService {
  private readonly server = inject(ServerService);

  /** Eventos activos con funciones futuras, para la home. */
  eventos(): Observable<ApiResponse<EventoHome[]>> {
    return this.server.get<EventoHome[]>('publico/eventos', undefined, { silencioso: true });
  }

  /** Eventos finalizados, los 12 más recientes. */
  eventosAnteriores(): Observable<ApiResponse<EventoAnterior[]>> {
    return this.server.get<EventoAnterior[]>('publico/eventos-anteriores', undefined, {
      silencioso: true,
    });
  }

  /** Contador de entradas vendidas. */
  stats(): Observable<ApiResponse<StatsPublicas>> {
    return this.server.get<StatsPublicas>('publico/eventos/stats', undefined, {
      silencioso: true,
    });
  }

  /** Ficha de un evento activo por su `enlace`; 404 si no existe o no está activo. */
  evento(enlace: string): Observable<ApiResponse<EventoPublico>> {
    return this.server.get<EventoPublico>(
      `publico/evento/${encodeURIComponent(enlace)}`,
      undefined,
      {
        silencioso: true,
      },
    );
  }

  /** Promociones abiertas de una función: las que se anuncian y se aplican solas. */
  promocionesFuncion(uuidFuncion: string): Observable<ApiResponse<PromocionPublica[]>> {
    return this.server.get<PromocionPublica[]>(
      `publico/funcion/${uuidFuncion}/promociones`,
      undefined,
      { silencioso: true },
    );
  }

  /** Secciones de una función con precio web vigente y disponibilidad. */
  seccionesFuncion(uuidFuncion: string): Observable<ApiResponse<SeccionPublica[]>> {
    return this.server.get<SeccionPublica[]>(
      `publico/funcion/${uuidFuncion}/secciones`,
      undefined,
      {
        silencioso: true,
      },
    );
  }
}
