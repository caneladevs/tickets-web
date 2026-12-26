import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Placeholder de F0. Checkout: comprador, envío, forma de pago, cuotas, cupón y pasarela (F7). */
@Component({
  selector: 'app-checkout',
  template: `
    <section class="contenido">
      <h1>Checkout</h1>
      <p>Venta {{ uuidVenta() }}.</p>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutComponent {
  readonly uuidVenta = input.required<string>();
}
