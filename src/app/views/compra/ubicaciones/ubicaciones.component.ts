import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Placeholder de F0. Selección de ubicaciones con el mapa de butacas (F6 y F7). */
@Component({
  selector: 'app-ubicaciones',
  template: `
    <section class="contenido">
      <h1>Elegí tus ubicaciones</h1>
      <p>Evento {{ uuidEvento() }}, función {{ uuidFuncion() }}, sección {{ uuidSeccion() }}.</p>
      <p>Pantalla en construcción.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UbicacionesComponent {
  readonly uuidEvento = input.required<string>();
  readonly uuidFuncion = input.required<string>();
  readonly uuidSeccion = input.required<string>();
}
