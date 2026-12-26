import { Injectable, computed, signal } from '@angular/core';

/** Cuenta los requests en vuelo; `app-spinner` muestra el overlay mientras `cargando()` sea true. */
@Injectable({ providedIn: 'root' })
export class LoaderService {
  private readonly pendientes = signal(0);

  readonly cargando = computed(() => this.pendientes() > 0);

  mostrar(): void {
    this.pendientes.update((n) => n + 1);
  }

  ocultar(): void {
    this.pendientes.update((n) => Math.max(0, n - 1));
  }
}
