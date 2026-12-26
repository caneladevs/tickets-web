import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder de F0. Mi perfil y mis compras (F7). */
@Component({
  selector: 'app-perfil',
  template: `
    <section class="contenido">
      <h1>Mi perfil</h1>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerfilComponent {}
