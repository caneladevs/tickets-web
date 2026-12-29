import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { alFallarImagen, urlImagenAncho } from '../../helpers/imagenes';
import { EventoHome } from '../../models/publico.model';

/** Tarjeta de un evento vigente en la home: imagen, nombre, próxima función, lugar y botón de compra. */
@Component({
  selector: 'app-card-evento',
  imports: [RouterLink, ButtonModule],
  template: `
    <article class="tarjeta">
      <a [routerLink]="['/evento', evento().enlace]" class="tarjeta__imagen-link">
        <img
          [src]="imagen()"
          [alt]="evento().nombre"
          class="tarjeta__imagen"
          loading="lazy"
          (error)="alFallar($event)"
        />
      </a>
      <div class="tarjeta__cuerpo">
        <h3 class="tarjeta__titulo">
          <a [routerLink]="['/evento', evento().enlace]">{{ evento().nombre }}</a>
        </h3>
        @if (evento().proxima_funcion; as funcion) {
          <p class="tarjeta__dato">
            <i class="pi pi-calendar" aria-hidden="true"></i>
            <span>{{ funcion.fechaString }} hs</span>
          </p>
          @if (funcion.lugar) {
            <p class="tarjeta__dato">
              <i class="pi pi-map-marker" aria-hidden="true"></i>
              <span>{{ funcion.lugar }}</span>
            </p>
          }
        }
        @if (evento().cantidad_funciones > 1) {
          <p class="tarjeta__dato tarjeta__dato--suave">
            {{ evento().cantidad_funciones }} funciones disponibles
          </p>
        }
        @if (evento().cuotas_texto; as cuotas) {
          <p class="tarjeta__cuotas" data-test="cuotas">
            <i class="pi pi-credit-card" aria-hidden="true"></i>
            <span>{{ cuotas }}</span>
          </p>
        }
      </div>
      <p-button
        [label]="etiquetaBoton()"
        icon="pi pi-ticket"
        styleClass="w-full"
        [routerLink]="['/evento', evento().enlace]"
      />
    </article>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .tarjeta {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--p-content-background);
      border-radius: var(--p-border-radius-lg, 0.75rem);
      overflow: hidden;
      box-shadow: 0 1px 3px rgb(0 0 0 / 0.1);
      transition:
        box-shadow 0.2s,
        transform 0.2s;
      &:hover {
        box-shadow: 0 8px 24px rgb(0 0 0 / 0.14);
        transform: translateY(-2px);
      }
    }
    .tarjeta__imagen-link {
      display: block;
      aspect-ratio: 16 / 9;
      background: var(--p-surface-100);
    }
    .tarjeta__imagen {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .tarjeta__cuerpo {
      flex: 1 1 auto;
      padding: 0.875rem 1rem 0.5rem;
    }
    .tarjeta__titulo {
      margin: 0 0 0.5rem;
      font-size: 1.0625rem;
      line-height: 1.3;
      a {
        color: inherit;
        text-decoration: none;
      }
    }
    .tarjeta__dato {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0 0 0.25rem;
      font-size: 0.875rem;
      color: var(--p-text-muted-color);
      i {
        color: var(--p-primary-color);
      }
    }
    .tarjeta__dato--suave {
      font-size: 0.8125rem;
    }
    .tarjeta__cuotas {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      margin: 0.375rem 0 0;
      padding: 0.25rem 0.625rem;
      border-radius: 999px;
      background: var(--p-primary-50, var(--p-highlight-background));
      color: var(--p-primary-800, var(--p-highlight-color));
      font-size: 0.8125rem;
      font-weight: 600;
    }
    p-button {
      display: block;
      padding: 0.5rem 1rem 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardEventoComponent {
  readonly evento = input.required<EventoHome>();

  protected readonly imagen = computed(() => urlImagenAncho(this.evento().imagenes.home, 800));
  protected readonly etiquetaBoton = computed(() =>
    this.evento().carga_datos ? 'Comprá tus bonos' : 'Comprá tus entradas',
  );

  protected alFallar(evento: Event): void {
    alFallarImagen(evento);
  }
}
