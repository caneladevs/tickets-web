import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder de F0. Página no encontrada o error. */
@Component({
  selector: 'app-error',
  template: `
    <section class="contenido">
      <h1>Error</h1>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorComponent {}
