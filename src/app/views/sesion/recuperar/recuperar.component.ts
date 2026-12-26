import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder de F0. Pantalla de sesión (F7). */
@Component({
  selector: 'app-recuperar',
  template: `
    <section class="contenido">
      <h1>Recuperar contraseña</h1>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecuperarComponent {}
