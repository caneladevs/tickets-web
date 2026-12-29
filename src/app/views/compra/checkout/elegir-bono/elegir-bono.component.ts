import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';
import { TramoLibre } from '../../../../shared/models/checkout.model';
import { CheckoutService } from '../../../../shared/services/checkout.service';

/** Números que se ven por página. */
const POR_PAGINA = 100;

/**
 * Grilla para elegir un número de bono entre los que la web puede vender. Pide los libres al
 * abrirse; el guardado de la compra los vuelve a controlar con bloqueo en la base.
 */
@Component({
  selector: 'app-elegir-bono',
  imports: [Button, FormsModule, Message, Select, Skeleton],
  template: `
    @if (error()) {
      <p-message severity="error">
        No pudimos cargar los números. Cerrá esta ventana y volvé a intentar.
      </p-message>
    } @else if (!cargado()) {
      <p-skeleton height="14rem" />
    } @else if (!cantidad()) {
      <p-message severity="warn">No quedan números libres.</p-message>
    } @else {
      <div class="barra">
        <p-select
          ariaLabel="Números que se muestran"
          [options]="paginas()"
          optionLabel="label"
          optionValue="value"
          [ngModel]="pagina()"
          (ngModelChange)="pagina.set($event)"
          appendTo="body"
        />
        <p-button label="Al azar" icon="pi pi-sync" [outlined]="true" (onClick)="alAzar()" />
      </div>
      <p class="ayuda">{{ cantidad() }} números libres. Los grises no se pueden elegir.</p>
      <div class="numeros" role="group" aria-label="Números de bono">
        @for (n of numeros(); track n.valor) {
          <button
            type="button"
            class="numero"
            [class.numero--actual]="n.valor === actual()"
            [disabled]="!n.libre"
            [attr.aria-label]="'Número ' + n.valor + (n.libre ? '' : ', no disponible')"
            (click)="elegido.emit(n.valor)"
          >
            {{ n.valor }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    .barra {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      justify-content: space-between;
    }
    .ayuda {
      margin: 0.75rem 0;
      font-size: 0.875rem;
      color: var(--p-text-muted-color);
    }
    .numeros {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(3.25rem, 1fr));
      gap: 0.4rem;
    }
    .numero {
      min-height: 2.75rem;
      padding: 0 0.25rem;
      border: 1px solid var(--p-primary-color);
      border-radius: 0.5rem;
      background: var(--surface-card, #fff);
      color: var(--p-text-color);
      font: inherit;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
    }
    .numero:hover:not(:disabled),
    .numero:focus-visible,
    .numero--actual:not(:disabled) {
      background: var(--p-primary-color);
      color: var(--p-primary-contrast-color);
    }
    .numero:disabled {
      border-color: transparent;
      background: var(--p-surface-100);
      color: var(--p-surface-400);
      cursor: not-allowed;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ElegirBonoComponent implements OnInit {
  private readonly checkout = inject(CheckoutService);

  readonly uuidVenta = input.required<string>();
  readonly uuidSeccion = input.required<string>();
  /** Número que ya tiene esta entrada. */
  readonly actual = input<number | null>(null);
  /** Números puestos en las otras entradas de la compra. */
  readonly usados = input<number[]>([]);
  readonly elegido = output<number>();

  protected readonly cargado = signal(false);
  protected readonly error = signal(false);
  protected readonly pagina = signal(0);
  private readonly desde = signal(1);
  private readonly hasta = signal(0);
  private readonly tramos = signal<TramoLibre[]>([]);

  protected readonly cantidad = computed(
    () =>
      this.tramos().reduce((total, [d, h]) => total + h - d + 1, 0) -
      this.usados().filter((n) => this.enTramo(n)).length,
  );
  protected readonly paginas = computed(() => {
    const total = Math.ceil((this.hasta() - this.desde() + 1) / POR_PAGINA);
    return Array.from({ length: total }, (_, i) => {
      const inicio = this.desde() + i * POR_PAGINA;
      const fin = Math.min(inicio + POR_PAGINA - 1, this.hasta());
      return { label: `Del ${inicio} al ${fin}`, value: i };
    });
  });
  protected readonly numeros = computed(() => {
    const inicio = this.desde() + this.pagina() * POR_PAGINA;
    const largo = Math.min(POR_PAGINA, this.hasta() - inicio + 1);
    return Array.from({ length: Math.max(largo, 0) }, (_, i) => ({
      valor: inicio + i,
      libre: this.libre(inicio + i),
    }));
  });

  ngOnInit(): void {
    this.checkout.bonosLibres(this.uuidVenta(), this.uuidSeccion()).subscribe({
      next: ({ records }) => {
        if (records?.numero_desde != null && records.numero_hasta != null) {
          this.desde.set(records.numero_desde);
          this.hasta.set(records.numero_hasta);
          this.tramos.set(records.libres ?? []);
          // Abre en la página del número actual o en la primera con algo libre.
          this.irA(this.actual() ?? records.libres?.[0]?.[0] ?? records.numero_desde);
        }
        this.cargado.set(true);
      },
      error: () => this.error.set(true),
    });
  }

  protected alAzar(): void {
    const libres = this.tramos()
      .flatMap(([d, h]) => Array.from({ length: h - d + 1 }, (_, i) => d + i))
      .filter((n) => this.libre(n) && n !== this.actual());
    if (libres.length) this.elegido.emit(libres[Math.floor(Math.random() * libres.length)]);
  }

  private irA(numero: number): void {
    const dentro = Math.min(Math.max(numero, this.desde()), this.hasta());
    this.pagina.set(Math.floor((dentro - this.desde()) / POR_PAGINA));
  }

  private enTramo(n: number): boolean {
    return this.tramos().some(([d, h]) => n >= d && n <= h);
  }

  private libre(n: number): boolean {
    return this.enTramo(n) && !this.usados().includes(n);
  }
}
