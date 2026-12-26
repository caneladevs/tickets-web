import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CardModule } from 'primeng/card';
import { BrandService } from '../../shared/services/brand.service';
import { ServerService } from '../../shared/services/server.service';

interface EstadoApi {
  status: string;
  database: string;
}

/** Inicio. Placeholder de F0: muestra la marca y el estado de la API (`GET /api/health`). */
@Component({
  selector: 'app-home',
  imports: [CardModule],
  template: `
    <section class="contenido">
      <h1>{{ brand.nombre() }}</h1>
      <p>Comprá tus entradas online.</p>
      <p-card header="Estado de la API">
        @if (estadoApi(); as estado) {
          <p>API: {{ estado.status }}. Base de datos: {{ estado.database }}.</p>
        } @else if (errorApi()) {
          <p class="p-error">{{ errorApi() }}</p>
        } @else {
          <p>Consultando...</p>
        }
      </p-card>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  protected readonly brand = inject(BrandService);
  private readonly server = inject(ServerService);

  protected readonly estadoApi = signal<EstadoApi | null>(null);
  protected readonly errorApi = signal<string | null>(null);

  constructor() {
    this.server.get<EstadoApi>('health', undefined, { silencioso: true }).subscribe({
      next: (res) => {
        if (res.status === 'success') {
          // health responde sin envelope: el cuerpo es el estado.
          const cuerpo = res as unknown as EstadoApi;
          this.estadoApi.set({ status: cuerpo.status, database: cuerpo.database });
        } else {
          this.errorApi.set(res.message || 'La API respondió con error');
        }
      },
      error: () => this.errorApi.set('No se pudo conectar con la API'),
    });
  }
}
