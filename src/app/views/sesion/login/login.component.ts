import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder de F0. Pantalla de sesión (F7). */
@Component({
  selector: 'app-login',
  template: `
    <section class="contenido">
      <h1>Iniciar sesión</h1>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {}
