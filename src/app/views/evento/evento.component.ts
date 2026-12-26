import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Placeholder de F0. Ficha del evento (F7): recibe `enlace` por `withComponentInputBinding`. */
@Component({
  selector: 'app-evento',
  template: `
    <section class="contenido">
      <h1>Evento</h1>
      <p>Enlace: {{ enlace() }}</p>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventoComponent {
  readonly enlace = input.required<string>();
}
