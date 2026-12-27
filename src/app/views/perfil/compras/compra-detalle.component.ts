import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { AuthService } from '../../../shared/services/auth.service';
import { SeoService } from '../../../shared/services/seo.service';
import { VentaWeb } from '../model/perfil.model';
import { PerfilService } from '../service/perfil.service';
import { esFinalizada, severidadEstado } from './estado-venta';

/**
 * Detalle de una compra del comprador: datos, entradas, pagos, descarga del PDF (solo
 * finalizada) y reenvío del mail. Si la compra no es suya o no existe, va a /error.
 */
@Component({
  selector: 'app-compra-detalle',
  imports: [RouterLink, CurrencyPipe, DatePipe, TagModule, SkeletonModule, Message, Button],
  templateUrl: './compra-detalle.component.html',
  styleUrl: './compra-detalle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompraDetalleComponent {
  readonly uuid = input.required<string>();

  private readonly perfilService = inject(PerfilService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly seo = inject(SeoService);

  protected readonly cargando = signal(true);
  protected readonly reenviando = signal(false);
  protected readonly compra = signal<VentaWeb | null>(null);
  protected readonly finalizada = computed(() => {
    const c = this.compra();
    return !!c && esFinalizada(c.id_estado);
  });
  protected readonly urlPdf = computed(() => this.perfilService.urlPdf(this.uuid()));
  protected readonly severidad = severidadEstado;

  constructor() {
    this.seo.pagina('Detalle de la compra');
    effect(() => this.cargar(this.uuid()));
  }

  protected reenviar(): void {
    if (this.reenviando()) return;
    this.reenviando.set(true);
    this.perfilService.reenviarMail(this.uuid()).subscribe({
      next: (res) => {
        this.reenviando.set(false);
        this.messageService.add({
          severity: res.status === 'success' ? 'success' : 'error',
          summary: res.status === 'success' ? 'Correo enviado' : 'No se pudo reenviar',
          detail: res.message,
          life: 4000,
        });
      },
      error: (err: unknown) => {
        this.reenviando.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo reenviar',
          detail: this.auth.mensajeError(err, 'Intentá de nuevo en unos minutos.'),
          life: 4000,
        });
      },
    });
  }

  /** Abre el PDF en otra pestaña: la cookie de sesión viaja sola porque es el mismo origen. */
  protected descargar(): void {
    window.open(this.urlPdf(), '_blank', 'noopener');
  }

  protected etiquetaEntrada(e: VentaWeb['ubicaciones'][number]): string {
    if (e.seccion?.tiene_ubicacion && e.ubicacionString)
      return `${e.seccionString} · ${e.ubicacionString}`;
    return e.seccionString || 'Entrada';
  }

  private cargar(uuid: string): void {
    this.cargando.set(true);
    this.perfilService.compra(uuid).subscribe({
      next: (res) => {
        this.cargando.set(false);
        if (res.status !== 'success' || !res.records) {
          void this.router.navigate(['/error']);
          return;
        }
        this.compra.set(res.records);
        this.seo.pagina(`Compra · ${res.records.eventoString}`);
      },
      error: () => void this.router.navigate(['/error']),
    });
  }
}
