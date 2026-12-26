import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ProgressSpinner } from 'primeng/progressspinner';
import { LoaderService } from '../../services/loader.service';

/** Overlay global mientras haya requests HTTP en vuelo (`LoaderService.cargando()`). */
@Component({
  selector: 'app-spinner',
  imports: [ProgressSpinner],
  template: `
    @if (loader.cargando()) {
      <div class="spinner-overlay" role="status" aria-live="polite" aria-label="Cargando">
        <p-progressspinner strokeWidth="4" animationDuration="0.8s" />
      </div>
    }
  `,
  styles: `
    .spinner-overlay {
      position: fixed;
      inset: 0;
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      background: color-mix(in srgb, var(--tk-ink) 18%, transparent);
      backdrop-filter: blur(1px);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpinnerComponent {
  protected readonly loader = inject(LoaderService);
}
