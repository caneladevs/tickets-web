// espejo de tickets-frontend (shared/components/mapa-butacas): mantener iguales a mano.
// Origen: ticketera/admin_chocon_migrate/src/app/boleteria/boleteria-ubicacion-leyenda
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BUTACA_TIPOS, UBICACION_ESTADOS } from '../../../../../common/globals';
import { ButacaComponent } from '../butaca/butaca.component';
import { UbicacionMapa } from '../mapa-butacas.model';

interface ItemLeyenda {
  etiqueta: string;
  butaca: UbicacionMapa;
  estado: number;
  /** Depende de las ventas de una función: no aplica al plano de un lugar. */
  deVenta?: boolean;
}

const butaca = (id_tipo_butaca: number): UbicacionMapa => ({
  fila: 0,
  columna: 0,
  numero: '',
  id_tipo_butaca,
  id_estado: UBICACION_ESTADOS.LIBRE,
});

/** Referencia de colores del mapa: estados por función y los dos tipos especiales. */
export const ITEMS_LEYENDA: ItemLeyenda[] = [
  { etiqueta: 'Libre', butaca: butaca(BUTACA_TIPOS.NORMAL), estado: UBICACION_ESTADOS.LIBRE },
  {
    etiqueta: 'Ocupada',
    butaca: butaca(BUTACA_TIPOS.NORMAL),
    estado: UBICACION_ESTADOS.OCUPADA,
    deVenta: true,
  },
  {
    etiqueta: 'Seleccionada',
    butaca: butaca(BUTACA_TIPOS.NORMAL),
    estado: UBICACION_ESTADOS.SELECCIONADA,
    deVenta: true,
  },
  {
    etiqueta: 'Reservada',
    butaca: butaca(BUTACA_TIPOS.NORMAL),
    estado: UBICACION_ESTADOS.RESERVADA,
    deVenta: true,
  },
  {
    etiqueta: 'Discapacitado',
    butaca: butaca(BUTACA_TIPOS.DISCAPACITADO),
    estado: UBICACION_ESTADOS.LIBRE,
  },
  {
    etiqueta: 'Bloqueada',
    butaca: butaca(BUTACA_TIPOS.BLOQUEADA),
    estado: UBICACION_ESTADOS.BLOQUEADA,
  },
];

@Component({
  selector: 'app-mapa-leyenda',
  imports: [ButacaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="leyenda" aria-label="Leyenda del mapa">
      @for (item of items(); track item.etiqueta) {
        <li class="leyenda__item">
          <app-butaca
            [butaca]="item.butaca"
            [estado]="item.estado"
            [size]="size()"
            [mostrarNumero]="false"
          />
          <span>{{ item.etiqueta }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    .leyenda {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 1rem;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 0.8125rem;
      color: var(--tk-ink, #333);
    }
    .leyenda__item {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }
  `,
})
export class MapaLeyendaComponent {
  readonly size = input(20);
  readonly conVentas = input(true);
  protected readonly items = computed(() =>
    ITEMS_LEYENDA.filter((i) => this.conVentas() || !i.deVenta),
  );
}
