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
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { VentaWebUbicacion } from '../../../shared/models/compra.model';
import { AuthService } from '../../../shared/services/auth.service';
import { SeoService } from '../../../shared/services/seo.service';
import { TransferenciaService } from '../../../shared/services/transferencia.service';
import { VentaWeb } from '../model/perfil.model';
import { PerfilService } from '../service/perfil.service';
import { esFinalizada, etiquetaEstado, severidadEstado } from './estado-venta';

/**
 * Detalle de una compra del comprador: datos, entradas, pagos, descarga del PDF (solo
 * finalizada) y reenvío del mail. Si la compra no es suya o no existe, va a /error. Por entrada,
 * la transferencia a otra cuenta (TIC-76): ofrecerla a un email, cancelar la pendiente o ver a
 * quién pasó.
 */
@Component({
  selector: 'app-compra-detalle',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    TagModule,
    SkeletonModule,
    Message,
    Button,
    Dialog,
    InputText,
    Textarea,
  ],
  templateUrl: './compra-detalle.component.html',
  styleUrl: './compra-detalle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompraDetalleComponent {
  readonly uuid = input.required<string>();

  private readonly perfilService = inject(PerfilService);
  private readonly transferenciaService = inject(TransferenciaService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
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
  protected readonly etiquetaEstado = etiquetaEstado;
  /** Hay al menos una entrada que todavía es del comprador (se puede descargar el PDF). */
  protected readonly tieneEntradasPropias = computed(
    () => !!this.compra()?.ubicaciones.some((e) => !e.transferida),
  );

  /** Entrada que se está por transferir (abre el diálogo). */
  protected readonly transfiriendo = signal<VentaWebUbicacion | null>(null);
  protected readonly enviando = signal(false);
  protected readonly errorTransferencia = signal<string | null>(null);
  /** uuid de la transferencia pendiente que se está cancelando. */
  protected readonly cancelando = signal<string | null>(null);
  protected readonly formTransferencia = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    mensaje: ['', [Validators.maxLength(250)]],
  });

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

  protected abrirTransferir(e: VentaWebUbicacion): void {
    this.formTransferencia.reset({ email: '', mensaje: '' });
    this.errorTransferencia.set(null);
    this.transfiriendo.set(e);
  }

  protected cerrarTransferir(): void {
    if (this.enviando()) return;
    this.transfiriendo.set(null);
  }

  protected invalidoTransferencia(campo: 'email' | 'mensaje'): boolean {
    const c = this.formTransferencia.controls[campo];
    return c.invalid && (c.dirty || c.touched);
  }

  /** Ofrece la entrada al email: queda Pendiente y el destinatario recibe el link por correo. */
  protected transferir(): void {
    const e = this.transfiriendo();
    if (!e || this.enviando()) return;
    if (this.formTransferencia.invalid) {
      this.formTransferencia.markAllAsTouched();
      return;
    }
    const { email, mensaje } = this.formTransferencia.getRawValue();
    this.enviando.set(true);
    this.errorTransferencia.set(null);
    this.transferenciaService
      .crear({ uuid_entrada: e.uuid, email: email.trim(), mensaje: mensaje.trim() || null })
      .subscribe({
        next: (res) => {
          this.enviando.set(false);
          if (res.status !== 'success') {
            this.errorTransferencia.set(res.message || 'No pudimos transferir la entrada.');
            return;
          }
          this.transfiriendo.set(null);
          this.messageService.add({
            severity: 'success',
            summary: 'Transferencia enviada',
            detail: res.message,
            life: 5000,
          });
          this.cargar(this.uuid());
        },
        error: (err: unknown) => {
          this.enviando.set(false);
          this.errorTransferencia.set(
            this.auth.mensajeError(err, 'No pudimos transferir la entrada.'),
          );
        },
      });
  }

  protected cancelarTransferencia(e: VentaWebUbicacion): void {
    const pendiente = e.transferencia_pendiente;
    if (!pendiente) return;
    this.confirmation.confirm({
      header: 'Cancelar la transferencia',
      message: `La entrada deja de estar ofrecida a ${pendiente.email} y sigue siendo tuya. El link que le mandamos deja de servir.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí, cancelar',
      rejectLabel: 'Volver',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.confirmarCancelacion(pendiente.uuid),
    });
  }

  private confirmarCancelacion(uuid: string): void {
    this.cancelando.set(uuid);
    this.transferenciaService.cancelar(uuid).subscribe({
      next: (res) => {
        this.cancelando.set(null);
        this.messageService.add({
          severity: res.status === 'success' ? 'info' : 'warn',
          summary: res.status === 'success' ? 'Transferencia cancelada' : 'No se pudo cancelar',
          detail: res.message,
          life: 4000,
        });
        this.cargar(this.uuid());
      },
      error: (err: unknown) => {
        this.cancelando.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cancelar',
          detail: this.auth.mensajeError(err, 'Probá de nuevo en unos segundos.'),
          life: 4000,
        });
      },
    });
  }

  protected etiquetaEntrada(e: VentaWeb['ubicaciones'][number]): string {
    // Butaca o número de bono; las secciones sin numerar no traen ninguno.
    if (e.ubicacionString) return `${e.seccionString} · ${e.ubicacionString}`;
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
