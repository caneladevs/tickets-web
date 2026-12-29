import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TagModule } from 'primeng/tag';
import { alFallarImagen, urlImagenAncho } from '../../helpers/imagenes';
import { EventoAnterior } from '../../models/publico.model';

/** Tarjeta chica de un evento finalizado: imagen, tipo de venta, nombre y fecha de la última función. */
@Component({
  selector: 'app-card-evento-anterior',
  imports: [RouterLink, DatePipe, TagModule],
  template: `
    <a [routerLink]="['/evento', evento().enlace]" class="anterior">
      <div class="anterior__imagen-wrap">
        <p-tag
          class="anterior__badge"
          [value]="evento().tipo_venta === 'BONO' ? 'Bonos' : 'Entradas'"
          [severity]="evento().tipo_venta === 'BONO' ? 'warn' : 'secondary'"
        />
        <img
          [src]="imagen()"
          [alt]="evento().nombre"
          class="anterior__imagen"
          loading="lazy"
          (error)="alFallar($event)"
        />
      </div>
      <div class="anterior__cuerpo">
        <h3 class="anterior__titulo">{{ evento().nombre }}</h3>
        @if (evento().ultima_funcion; as funcion) {
          <span class="anterior__fecha">{{
            funcion.fecha_desde | date: 'dd/MM/yyyy' : '-0300'
          }}</span>
        }
      </div>
    </a>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .anterior {
      display: flex;
      flex-direction: column;
      height: 100%;
      color: inherit;
      text-decoration: none;
      background: var(--p-content-background);
      border-radius: var(--p-border-radius-lg, 0.75rem);
      overflow: hidden;
      box-shadow: 0 1px 3px rgb(0 0 0 / 0.08);
      &:hover .anterior__imagen {
        transform: scale(1.03);
      }
    }
    .anterior__imagen-wrap {
      position: relative;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      background: var(--p-surface-100);
    }
    .anterior__badge {
      position: absolute;
      top: 0.5rem;
      left: 0.5rem;
      z-index: 1;
    }
    .anterior__imagen {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      filter: grayscale(0.35);
      transition: transform 0.25s;
    }
    .anterior__cuerpo {
      padding: 0.625rem 0.75rem 0.75rem;
    }
    .anterior__titulo {
      margin: 0 0 0.125rem;
      font-size: 0.9375rem;
      line-height: 1.3;
    }
    .anterior__fecha {
      font-size: 0.8125rem;
      color: var(--p-text-muted-color);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardEventoAnteriorComponent {
  readonly evento = input.required<EventoAnterior>();

  protected readonly imagen = computed(() => urlImagenAncho(this.evento().imagen_home, 800));

  protected alFallar(evento: Event): void {
    alFallarImagen(evento);
  }
}
