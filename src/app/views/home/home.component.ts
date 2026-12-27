import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { CardEventoAnteriorComponent } from '../../shared/components/card-evento-anterior/card-evento-anterior.component';
import { CardEventoComponent } from '../../shared/components/card-evento/card-evento.component';
import {
  Banner,
  SliderEventosComponent,
} from '../../shared/components/slider-eventos/slider-eventos.component';
import { EventoAnterior, EventoHome, StatsPublicas } from '../../shared/models/publico.model';
import { BrandService } from '../../shared/services/brand.service';
import { PublicoService } from '../../shared/services/publico.service';

/** Cuántos eventos anteriores se muestran antes de "Ver más". */
export const ANTERIORES_INICIALES = 6;

/**
 * Inicio: slider con las imágenes de los eventos vigentes, grilla de próximos eventos, bloque de
 * contacto con el contador de entradas vendidas, eventos anteriores y pasarelas con las que se opera.
 */
@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    DecimalPipe,
    ButtonModule,
    SkeletonModule,
    SliderEventosComponent,
    CardEventoComponent,
    CardEventoAnteriorComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  protected readonly brand = inject(BrandService);
  private readonly publico = inject(PublicoService);

  protected readonly eventos = signal<EventoHome[] | null>(null);
  protected readonly errorEventos = signal(false);
  protected readonly anteriores = signal<EventoAnterior[]>([]);
  protected readonly stats = signal<StatsPublicas | null>(null);
  protected readonly mostrarTodosAnteriores = signal(false);

  /** Banners del slider: la imagen `slider` de cada evento (o `home` si no tiene). */
  protected readonly banners = computed<Banner[]>(() =>
    (this.eventos() ?? []).flatMap((e) => {
      const imagen = e.imagenes.slider ?? e.imagenes.home;
      return imagen ? [{ imagen, alt: e.nombre, enlace: e.enlace }] : [];
    }),
  );
  protected readonly anterioresVisibles = computed(() =>
    this.mostrarTodosAnteriores()
      ? this.anteriores()
      : this.anteriores().slice(0, ANTERIORES_INICIALES),
  );
  protected readonly hayMasAnteriores = computed(
    () => this.anteriores().length > ANTERIORES_INICIALES,
  );
  protected readonly esqueletos = [0, 1, 2, 3];

  constructor() {
    this.publico.eventos().subscribe({
      next: (res) => {
        if (res.status === 'success') this.eventos.set(res.records ?? []);
        else this.fallo();
      },
      error: () => this.fallo(),
    });
    this.publico.eventosAnteriores().subscribe({
      next: (res) => this.anteriores.set(res.status === 'success' ? (res.records ?? []) : []),
      error: () => this.anteriores.set([]),
    });
    this.publico.stats().subscribe({
      next: (res) => this.stats.set(res.status === 'success' ? res.records : null),
      error: () => this.stats.set(null),
    });
  }

  protected alternarAnteriores(): void {
    this.mostrarTodosAnteriores.update((v) => !v);
  }

  private fallo(): void {
    this.eventos.set([]);
    this.errorEventos.set(true);
  }
}
