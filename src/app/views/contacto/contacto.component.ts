import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder de F0. Contacto (F7, con reCAPTCHA). */
@Component({
  selector: 'app-contacto',
  template: `
    <section class="contenido">
      <h1>Contacto</h1>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactoComponent {}
