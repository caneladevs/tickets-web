import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder de F0. Pantalla de sesión (F7). */
@Component({
  selector: 'app-registro',
  template: `
    <section class="contenido">
      <h1>Registrate</h1>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistroComponent {}
