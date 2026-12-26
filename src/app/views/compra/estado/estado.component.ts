import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Placeholder de F0. Estado final de la compra: pendiente, finalizada o cancelada (F7). */
@Component({
  selector: 'app-estado-compra',
  template: `
    <section class="contenido">
      <h1>Compra {{ estado }}</h1>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoCompraComponent {
  protected readonly estado: string = inject(ActivatedRoute).snapshot.data['estado'] ?? '';
}
