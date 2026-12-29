import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { CardEventoAnteriorComponent } from '../../shared/components/card-evento-anterior/card-evento-anterior.component';
import { EventoAnterior } from '../../shared/models/publico.model';
import { PublicoService } from '../../shared/services/publico.service';

/**
 * Página de eventos anteriores: todos los eventos finalizados, del más reciente al más viejo.
 * La home muestra solo los últimos y enlaza acá.
 */
@Component({
  selector: 'app-eventos-anteriores',
  imports: [RouterLink, ButtonModule, SkeletonModule, CardEventoAnteriorComponent],
  templateUrl: './eventos-anteriores.component.html',
  styleUrl: './eventos-anteriores.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventosAnterioresComponent {
  private readonly publico = inject(PublicoService);

  protected readonly eventos = signal<EventoAnterior[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  protected readonly esqueletos = [0, 1, 2, 3, 4, 5];

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.publico.eventosAnteriores(true).subscribe({
      next: (res) => {
        if (res.status === 'success') this.eventos.set(res.records ?? []);
        else this.error.set(true);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }
}
