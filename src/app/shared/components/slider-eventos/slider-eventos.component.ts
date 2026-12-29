import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarouselModule } from 'primeng/carousel';
import { alFallarImagen, srcsetImagen, urlImagen } from '../../helpers/imagenes';

/** Un banner del slider: imagen y, si apunta a un evento, su enlace. */
export interface Banner {
  imagen: string;
  alt: string;
  enlace: string | null;
}

/**
 * Slider de la home con las imágenes `slider` (o `home` si no hay) de los eventos vigentes.
 * Autoplay cada 6 s, circular, con navegadores e indicadores accesibles de PrimeNG.
 */
@Component({
  selector: 'app-slider-eventos',
  imports: [CarouselModule, RouterLink],
  template: `
    @if (banners().length) {
      <p-carousel
        [value]="banners()"
        [numVisible]="1"
        [numScroll]="1"
        [circular]="banners().length > 1"
        [autoplayInterval]="banners().length > 1 ? 6000 : 0"
        [showNavigators]="banners().length > 1"
        [showIndicators]="banners().length > 1"
        styleClass="slider"
      >
        <ng-template let-banner #item>
          @if (banner.enlace) {
            <a [routerLink]="['/evento', banner.enlace]" class="slider__item">
              <img
                [src]="url(banner.imagen)"
                [attr.srcset]="srcset(banner.imagen)"
                sizes="100vw"
                [alt]="banner.alt"
                class="slider__imagen"
                (error)="alFallar($event)"
              />
            </a>
          } @else {
            <div class="slider__item">
              <img
                [src]="url(banner.imagen)"
                [attr.srcset]="srcset(banner.imagen)"
                sizes="100vw"
                [alt]="banner.alt"
                class="slider__imagen"
                (error)="alFallar($event)"
              />
            </div>
          }
        </ng-template>
      </p-carousel>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .slider__item {
      display: block;
      aspect-ratio: 21 / 9;
      background: var(--p-surface-200);
      border-radius: var(--p-border-radius-lg, 0.75rem);
      overflow: hidden;
      @media (max-width: 767px) {
        aspect-ratio: 16 / 9;
      }
    }
    .slider__imagen {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SliderEventosComponent {
  readonly banners = input.required<Banner[]>();

  protected readonly cantidad = computed(() => this.banners().length);

  protected url(ruta: string): string {
    return urlImagen(ruta);
  }

  protected srcset(ruta: string): string | null {
    return srcsetImagen(ruta);
  }

  protected alFallar(evento: Event): void {
    alFallarImagen(evento);
  }
}
