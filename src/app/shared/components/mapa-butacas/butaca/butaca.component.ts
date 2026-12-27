// espejo de tickets-frontend (shared/components/mapa-butacas): mantener iguales a mano.
// Origen: ticketera/admin_chocon_migrate/src/app/shared/butaca/butaca.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { BUTACA_TIPOS, UBICACION_ESTADOS } from '../../../../../common/globals';
import { colorButaca, UbicacionMapa } from '../mapa-butacas.model';

/**
 * Una butaca: ícono SVG inline según el tipo (común, discapacitado, bloqueada) coloreado por
 * estado, con el número encima. Sin lógica de negocio: el mapa decide qué estado pintar.
 */
@Component({
  selector: 'app-butaca',
  imports: [],
  templateUrl: './butaca.component.html',
  styleUrl: './butaca.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--butaca-size.px]': 'size()' },
})
export class ButacaComponent {
  readonly butaca = input.required<UbicacionMapa>();
  /** Estado a pintar; puede diferir del de la butaca mientras está seleccionada. */
  readonly estado = input<number>(UBICACION_ESTADOS.LIBRE);
  /** Modo configuración: doble clic sobre la butaca habilita el número para editarlo en línea. */
  readonly editable = input(false);
  /** Lado en px: 30 configuración, 27 boletería, 24 web móvil. */
  readonly size = input(30);
  readonly mostrarNumero = input(true);
  readonly changeNumero = output<string>();

  protected readonly color = computed(() =>
    colorButaca(this.butaca().id_tipo_butaca, this.estado()),
  );
  protected readonly icono = computed(() => {
    const tipo = this.butaca().id_tipo_butaca;
    if (tipo === BUTACA_TIPOS.DISCAPACITADO) return 'discapacitado';
    if (tipo === BUTACA_TIPOS.BLOQUEADA) return 'bloqueada';
    return 'comun';
  });
  protected readonly fontSize = computed(() => Math.round(this.size() * 0.43));
  /** El input del número solo toma el puntero mientras se edita, para no tapar el pincel. */
  protected readonly editando = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected empezarEdicion() {
    if (!this.editable()) return;
    this.editando.set(true);
    queueMicrotask(() => this.host.nativeElement.querySelector('input')?.focus());
  }

  protected terminarEdicion() {
    this.editando.set(false);
  }

  protected onNumeroChange(event: Event) {
    const valor = (event.target as HTMLInputElement).value;
    if (valor !== null && valor !== undefined) this.changeNumero.emit(valor);
    this.editando.set(false);
  }
}
