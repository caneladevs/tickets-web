import { NgTemplateOutlet } from '@angular/common';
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
import { ButtonModule } from 'primeng/button';
import { Skeleton } from 'primeng/skeleton';
import { firstValueFrom } from 'rxjs';
import { TRANSFERENCIA_ESTADOS } from '../../../common/globals';
import {
  CODIGO_TRANSFERENCIA_NO_PENDIENTE,
  CODIGO_TRANSFERENCIA_PROPIA,
  CODIGO_TRANSFERENCIA_VENCIDA,
  LandingTransferencia,
  TransferenciaAceptada,
} from '../../shared/models/transferencia.model';
import { AuthService } from '../../shared/services/auth.service';
import { SeoService } from '../../shared/services/seo.service';
import { TransferenciaService } from '../../shared/services/transferencia.service';

/** Cómo se muestra el link según lo que diga la API y si hay sesión. */
export type VistaTransferencia =
  'cargando' | 'sin-sesion' | 'vigente' | 'aceptada' | 'rechazada' | 'no-vigente' | 'error';

/**
 * Link del correo de transferencia (`transferencia/:token`, TIC-76). Es público: muestra evento,
 * función, sección y quién la manda; para aceptar o rechazar hace falta sesión (se vuelve acá
 * después de ingresar o registrarse). Al aceptar, la entrada pasa a la cuenta logueada con un QR
 * nuevo y se ofrece ir a mis compras.
 */
@Component({
  selector: 'app-transferencia-token',
  imports: [NgTemplateOutlet, RouterLink, ButtonModule, Skeleton],
  templateUrl: './transferencia-token.component.html',
  styleUrl: './transferencia-token.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransferenciaTokenComponent {
  private readonly transferencia = inject(TransferenciaService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly seo = inject(SeoService);

  /** Token del link (ruta). */
  readonly token = input.required<string>();

  protected readonly landing = signal<LandingTransferencia | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly procesando = signal<'aceptar' | 'rechazar' | null>(null);
  protected readonly aceptada = signal<TransferenciaAceptada | null>(null);
  protected readonly rechazada = signal(false);

  protected readonly vista = computed<VistaTransferencia>(() => {
    if (this.error()) return 'error';
    if (this.aceptada()) return 'aceptada';
    if (this.rechazada()) return 'rechazada';
    const l = this.landing();
    if (!l) return 'cargando';
    if (!l.vigente) return 'no-vigente';
    return this.auth.logueado() ? 'vigente' : 'sin-sesion';
  });

  protected readonly ESTADOS = TRANSFERENCIA_ESTADOS;

  constructor() {
    this.seo.pagina('Te transfirieron una entrada');
    effect(() => void this.cargar(this.token()));
  }

  private async cargar(token: string) {
    this.landing.set(null);
    this.error.set(null);
    try {
      const res = await firstValueFrom(this.transferencia.porToken(token));
      if (res.status !== 'success' || !res.records) {
        this.error.set(res.message || 'El link no existe o ya no está disponible.');
        return;
      }
      this.landing.set(res.records);
      // También para quien ingresa desde el encabezado y no desde los botones de la tarjeta.
      if (res.records.vigente && !this.auth.logueado()) {
        this.auth.returnUrl.set(`/transferencia/${token}`);
      }
    } catch (err: unknown) {
      this.error.set(this.auth.mensajeError(err, 'El link no existe o ya no está disponible.'));
    }
  }

  /** Guarda esta página como destino y va al login o al registro. */
  protected ingresar(destino: 'login' | 'registro') {
    this.auth.returnUrl.set(`/transferencia/${this.token()}`);
    void this.router.navigate(['/sesion', destino]);
  }

  protected async aceptar() {
    if (this.procesando()) return;
    this.procesando.set('aceptar');
    try {
      const res = await firstValueFrom(this.transferencia.aceptar(this.token()));
      if (res.status === 'success') {
        this.aceptada.set(res.records);
        this.messages.add({
          severity: 'success',
          summary: 'Entrada aceptada',
          detail: res.message,
          life: 5000,
        });
        return;
      }
      await this.manejarRechazoApi(res.code, res.message, 'No se pudo aceptar');
    } catch (err: unknown) {
      this.messages.add({
        severity: 'error',
        summary: 'No se pudo aceptar',
        detail: this.auth.mensajeError(err, 'Probá de nuevo en unos segundos.'),
        life: 5000,
      });
    } finally {
      this.procesando.set(null);
    }
  }

  protected async rechazar() {
    if (this.procesando()) return;
    this.procesando.set('rechazar');
    try {
      const res = await firstValueFrom(this.transferencia.rechazar(this.token()));
      if (res.status === 'success') {
        this.rechazada.set(true);
        return;
      }
      await this.manejarRechazoApi(res.code, res.message, 'No se pudo rechazar');
    } catch (err: unknown) {
      this.messages.add({
        severity: 'error',
        summary: 'No se pudo rechazar',
        detail: this.auth.mensajeError(err, 'Probá de nuevo en unos segundos.'),
        life: 5000,
      });
    } finally {
      this.procesando.set(null);
    }
  }

  /** Si cambió de estado entre que se abrió la página y se tocó el botón, se recarga la landing. */
  private async manejarRechazoApi(code: string | undefined, message: string, resumen: string) {
    if (code === CODIGO_TRANSFERENCIA_VENCIDA || code === CODIGO_TRANSFERENCIA_NO_PENDIENTE) {
      await this.cargar(this.token());
    }
    this.messages.add({
      severity: code === CODIGO_TRANSFERENCIA_PROPIA ? 'info' : 'warn',
      summary: resumen,
      detail: message || 'Probá de nuevo en unos segundos.',
      life: 6000,
    });
  }
}
