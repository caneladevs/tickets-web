import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Message } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { AuthService } from '../../../shared/services/auth.service';
import { SeoService } from '../../../shared/services/seo.service';
import { VentaWeb } from '../model/perfil.model';
import { PerfilService } from '../service/perfil.service';
import { severidadEstado } from './estado-venta';

/** Mis compras: las finalizadas y pendientes del comprador, de la más reciente a la más vieja. */
@Component({
  selector: 'app-compras',
  imports: [RouterLink, CurrencyPipe, TagModule, SkeletonModule, Message],
  templateUrl: './compras.component.html',
  styleUrl: './compras.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComprasComponent {
  private readonly perfilService = inject(PerfilService);
  private readonly auth = inject(AuthService);
  private readonly seo = inject(SeoService);

  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly compras = signal<VentaWeb[]>([]);
  protected readonly severidad = severidadEstado;

  constructor() {
    this.seo.pagina('Mis compras', 'Tus entradas compradas y las compras pendientes.');
    this.perfilService.misCompras().subscribe({
      next: (res) => {
        this.cargando.set(false);
        if (res.status !== 'success') {
          this.error.set(res.message);
          return;
        }
        // El backend ya ordena por id desc; se reordena por fecha por si cambia.
        const lista = [...(res.records ?? [])].sort((a, b) =>
          String(b.createdAtString).localeCompare(String(a.createdAtString)),
        );
        this.compras.set(res.records ?? lista);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.error.set(this.auth.mensajeError(err, 'No pudimos cargar tus compras.'));
      },
    });
  }
}
