// espejo de tickets-frontend (shared/components/mapa-butacas): mantener iguales a mano. La web no
// incluye DragDropModule ni el modo configuración (única diferencia entre los dos espejos).
// Origen: ticketera-web/src/app/views/compra/ubicacion-mapa y admin_chocon_migrate boleteria-ubicacion.
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { MessageService } from 'primeng/api';
import { UBICACION_ESTADOS } from '../../../../common/globals';
import { ButacaComponent } from './butaca/butaca.component';
import { MapaLeyendaComponent } from './mapa-leyenda/mapa-leyenda.component';
import {
  armarGrilla,
  CeldaMapa,
  esDisponible,
  estadoEfectivo,
  etiquetaCelda,
  indicesAlias,
  ModoMapa,
  SeccionMapa,
  UbicacionMapa,
} from './mapa-butacas.model';

/**
 * Mapa de butacas de una sección: tabla de filas × columnas con un `app-butaca` por celda, alias
 * de filas y columnas, leyenda y selección. Dos modos:
 * - `seleccion`: compra; clic o Enter sobre una disponible la agrega o la quita de
 *   `seleccionadas` (hasta `maxSeleccion`); clic sobre una no disponible emite `ubicacionClick`.
 * - `lectura`: solo pinta.
 */
@Component({
  selector: 'app-mapa-butacas',
  imports: [ButacaComponent, MapaLeyendaComponent],
  templateUrl: './mapa-butacas.component.html',
  styleUrl: './mapa-butacas.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.mapa--seleccion]': 'modo() === "seleccion"',
    '[class.mapa--lectura]': 'modo() === "lectura"',
  },
})
export class MapaButacasComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly messageService = inject(MessageService, { optional: true });

  readonly seccion = input.required<SeccionMapa>();
  readonly ubicaciones = input.required<UbicacionMapa[]>();
  readonly modo = input<ModoMapa>('lectura');
  /** uuids seleccionados; two-way con el padre. */
  readonly seleccionadas = model<string[]>([]);
  /** Máximo de butacas seleccionables; null = sin límite. */
  readonly maxSeleccion = input<number | null>(null);
  readonly leyenda = input(true);
  /** Lado de cada butaca en px; por defecto 27 (24 en móvil lo decide el padre con `size`). */
  readonly size = input<number | null>(null);

  readonly seleccionChange = output<string[]>();
  readonly ubicacionClick = output<UbicacionMapa>();
  readonly limiteAlcanzado = output<number>();

  protected readonly sizeEfectivo = computed(() => this.size() ?? 27);

  readonly ubicacionesTrabajo = linkedSignal<UbicacionMapa[]>(() =>
    this.ubicaciones().map((u) => ({ ...u })),
  );
  protected readonly aliasTrabajo = linkedSignal(() => indicesAlias(this.seccion().configs));

  protected readonly celdas = computed<CeldaMapa[][]>(() =>
    armarGrilla(this.seccion(), this.ubicacionesTrabajo()),
  );
  protected readonly columnas = computed(() =>
    Array.from({ length: this.seccion().columnas }, (_, i) => i + 1),
  );
  protected readonly seleccionSet = computed(() => new Set(this.seleccionadas()));
  readonly disponibles = computed(
    () => this.ubicacionesTrabajo().filter((u) => esDisponible(u)).length,
  );
  readonly cantidadButacas = computed(() => this.ubicacionesTrabajo().length);

  protected aliasFila(fila: number): string | undefined {
    return this.aliasTrabajo().filas.get(fila);
  }

  protected aliasColumna(columna: number): string | undefined {
    return this.aliasTrabajo().columnas.get(columna);
  }

  /** Estado que se pinta: seleccionada manda sobre el estado de la butaca. */
  protected estadoDe(celda: CeldaMapa): number {
    const u = celda.ubicacion;
    if (!u) return UBICACION_ESTADOS.LIBRE;
    if (u.uuid && this.seleccionSet().has(u.uuid)) return UBICACION_ESTADOS.SELECCIONADA;
    return estadoEfectivo(u);
  }

  protected etiqueta(celda: CeldaMapa): string {
    return etiquetaCelda(celda, this.aliasFila(celda.fila), this.estadoDe(celda));
  }

  protected esSeleccionable(celda: CeldaMapa): boolean {
    return this.modo() === 'seleccion' && esDisponible(celda.ubicacion);
  }

  protected estaSeleccionada(celda: CeldaMapa): boolean {
    return !!celda.ubicacion?.uuid && this.seleccionSet().has(celda.ubicacion.uuid);
  }

  protected onCeldaClick(celda: CeldaMapa) {
    if (!celda.ubicacion) return;
    if (this.modo() === 'lectura') {
      this.ubicacionClick.emit(celda.ubicacion);
      return;
    }
    if (!esDisponible(celda.ubicacion) || !celda.ubicacion.uuid) {
      this.ubicacionClick.emit(celda.ubicacion);
      return;
    }
    this.alternarSeleccion(celda.ubicacion);
  }

  private alternarSeleccion(u: UbicacionMapa) {
    const uuid = u.uuid as string;
    const actual = this.seleccionadas();
    if (actual.includes(uuid)) {
      this.setSeleccion(actual.filter((x) => x !== uuid));
      return;
    }
    const max = this.maxSeleccion();
    if (max !== null && actual.length >= max) {
      this.limiteAlcanzado.emit(max);
      this.messageService?.add({
        severity: 'warn',
        summary: 'Límite de entradas',
        detail: `Máximo ${max} ${max === 1 ? 'entrada' : 'entradas'} por compra`,
        life: 3000,
      });
      return;
    }
    this.setSeleccion([...actual, uuid]);
    this.ubicacionClick.emit(u);
  }

  private setSeleccion(uuids: string[]) {
    this.seleccionadas.set(uuids);
    this.seleccionChange.emit(uuids);
  }

  /** Flechas mueven el foco por la grilla; Enter o espacio seleccionan (lo hace el botón). */
  protected onGridKeydown(event: KeyboardEvent) {
    const teclas: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const delta = teclas[event.key];
    if (!delta) return;
    const actual = event.target as HTMLElement | null;
    const fila = Number(actual?.dataset['fila']);
    const columna = Number(actual?.dataset['columna']);
    if (!Number.isFinite(fila) || !Number.isFinite(columna)) return;
    event.preventDefault();
    this.enfocarCelda(fila + delta[0], columna + delta[1], delta);
  }

  private enfocarCelda(fila: number, columna: number, delta: [number, number]) {
    const grilla = this.celdas();
    const inicio = grilla[0]?.[0]?.fila ?? 1;
    const totalFilas = grilla.length;
    const totalColumnas = this.seccion().columnas;
    let f = fila;
    let c = columna;
    while (f >= inicio && f < inicio + totalFilas && c >= 1 && c <= totalColumnas) {
      const objetivo = this.host.nativeElement.querySelector<HTMLElement>(
        `[data-fila="${f}"][data-columna="${c}"]`,
      );
      if (objetivo && !objetivo.hasAttribute('disabled')) {
        objetivo.focus();
        return;
      }
      f += delta[0];
      c += delta[1];
    }
  }

  protected trackCelda(_: number, celda: CeldaMapa): string {
    return `${celda.fila}:${celda.columna}`;
  }
}
