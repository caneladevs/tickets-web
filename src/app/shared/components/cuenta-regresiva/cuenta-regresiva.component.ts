import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

/**
 * Cuenta regresiva hasta `vencimiento` (ISO o Date), en mm:ss. Emite `vencida` una sola vez al
 * llegar a cero. La usan la selección de ubicaciones (reserva recién hecha) y el checkout.
 */
@Component({
  selector: 'app-cuenta-regresiva',
  template: `
    <span class="cuenta" [class.cuenta--urgente]="urgente()" role="timer" aria-live="polite">
      <i class="pi pi-clock" aria-hidden="true"></i>
      @if (vencidaSignal()) {
        <span>Tiempo agotado</span>
      } @else {
        <span
          >{{ etiqueta() }} <strong>{{ texto() }}</strong></span
        >
      }
    </span>
  `,
  styles: `
    .cuenta {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.9375rem;
      color: var(--p-text-muted-color);
    }
    .cuenta strong {
      font-variant-numeric: tabular-nums;
      color: var(--p-text-color);
    }
    .cuenta--urgente,
    .cuenta--urgente strong {
      color: var(--p-red-600);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CuentaRegresivaComponent {
  readonly vencimiento = input.required<string | Date | null>();
  readonly etiqueta = input('Te quedan');
  /** Segundos desde los que se marca como urgente (rojo). */
  readonly umbralUrgente = input(120);
  readonly vencida = output<void>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly ahora = signal(Date.now());
  private emitida = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  protected readonly restante = computed(() => {
    const v = this.vencimiento();
    if (!v) return 0;
    const fin = v instanceof Date ? v.getTime() : new Date(v).getTime();
    return Math.max(0, Math.floor((fin - this.ahora()) / 1000));
  });
  protected readonly vencidaSignal = computed(() => !!this.vencimiento() && this.restante() === 0);
  protected readonly urgente = computed(
    () => !this.vencidaSignal() && this.restante() <= this.umbralUrgente(),
  );
  protected readonly texto = computed(() => {
    const s = this.restante();
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.detener());
    effect(() => {
      // Cada cambio de vencimiento reinicia el reloj y vuelve a permitir emitir `vencida`.
      this.vencimiento();
      this.emitida = false;
      this.ahora.set(Date.now());
      this.detener();
      this.timer = setInterval(() => this.tick(), 1000);
    });
    effect(() => {
      if (this.vencidaSignal() && !this.emitida) {
        this.emitida = true;
        this.detener();
        this.vencida.emit();
      }
    });
  }

  private tick() {
    this.ahora.set(Date.now());
  }

  private detener() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
