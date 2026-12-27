import { CurrencyPipe, DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Skeleton } from 'primeng/skeleton';
import { firstValueFrom } from 'rxjs';
import { PASARELAS, VENTA_ESTADOS } from '../../../../common/globals';
import { VentaWeb } from '../../../shared/models/compra.model';
import { AnalyticsService } from '../../../shared/services/analytics.service';
import { AuthService } from '../../../shared/services/auth.service';
import { CheckoutService } from '../../../shared/services/checkout.service';
import { CompraService } from '../../../shared/services/compra.service';
import { SeoService } from '../../../shared/services/seo.service';

/** Con qué volvió el comprador (ruta); el estado real lo dice la API. */
export type ResultadoRuta =
  'finalizada' | 'pendiente' | 'cancelada' | 'exito' | 'error' | 'retorno';

/** Cómo se muestra la compra, según `id_estado`. */
export type Vista =
  'cargando' | 'confirmando' | 'finalizada' | 'pendiente' | 'rechazada' | 'cancelada' | 'error';

/** Mientras la pasarela confirma, se vuelve a pedir la venta cada 3 s durante 60 s. */
const INTERVALO_MS = 3000;
const MAXIMO_MS = 60_000;

/**
 * Estado de la compra (`compra/:uuid/finalizada|pendiente|cancelada|exito|error|retorno`). Las
 * pasarelas devuelven al comprador a `exito`, `pendiente` o `error`, pero lo que se muestra sale
 * del estado real de la venta: finalizada (PDF y reenvío del correo), pendiente de pago
 * (instrucciones y reintentar), rechazada (reintentar) o cancelada (volver a comprar). Si la
 * venta sigue en Creada, vuelve al checkout. Reemplaza `compra/finalizada|pendiente|cancelada`.
 */
@Component({
  selector: 'app-estado-compra',
  imports: [CurrencyPipe, DatePipe, NgTemplateOutlet, RouterLink, Button, Skeleton],
  templateUrl: './estado.component.html',
  styleUrl: './estado.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoCompraComponent {
  private readonly compra = inject(CompraService);
  private readonly checkout = inject(CheckoutService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly analytics = inject(AnalyticsService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  /** uuid de la venta (ruta). */
  readonly uuid = input.required<string>();
  protected readonly resultado: ResultadoRuta =
    (inject(ActivatedRoute).snapshot.data['resultado'] as ResultadoRuta | undefined) ?? 'retorno';

  protected readonly venta = signal<VentaWeb | null>(null);
  protected readonly error = signal<string | null>(null);
  /** Pasó el minuto de espera y la pasarela todavía no confirmó. */
  protected readonly esperaAgotada = signal(false);
  protected readonly descargando = signal(false);
  protected readonly reenviando = signal(false);
  protected readonly reintentando = signal(false);

  protected readonly vista = computed<Vista>(() => {
    if (this.error()) return 'error';
    const v = this.venta();
    if (!v) return 'cargando';
    switch (v.id_estado) {
      case VENTA_ESTADOS.FINALIZADA:
        return 'finalizada';
      case VENTA_ESTADOS.PROCESO_PAGO:
        return this.esperaAgotada() ? 'pendiente' : 'confirmando';
      case VENTA_ESTADOS.PENDIENTE_PAGO:
      case VENTA_ESTADOS.PENDIENTE_PAGO_GATEWAY:
        return 'pendiente';
      case VENTA_ESTADOS.PAGO_RECHAZADO:
        return 'rechazada';
      case VENTA_ESTADOS.CANCELADA_SISTEMA:
      case VENTA_ESTADOS.CANCELADA_USUARIO:
        return 'cancelada';
      default:
        return 'cargando';
    }
  });
  /** La venta espera una transferencia o el pago en boletería (sin pasarela o pasarela manual). */
  protected readonly pagoManual = computed(() => {
    const v = this.venta();
    if (!v || v.id_estado !== VENTA_ESTADOS.PENDIENTE_PAGO) return false;
    const pasarela = v.cuota?.forma_pago?.id_pasarela ?? null;
    return pasarela === null || pasarela === PASARELAS.MANUAL;
  });
  protected readonly enlaceEvento = computed(() => this.venta()?.evento?.enlace ?? null);

  private timer: ReturnType<typeof setTimeout> | null = null;
  private inicioEspera = 0;
  private finalizadaRegistrada = false;

  constructor() {
    this.seo.pagina('Tu compra');
    this.destroyRef.onDestroy(() => this.detener());
    effect(() => {
      const uuid = this.uuid();
      this.detener();
      this.venta.set(null);
      this.error.set(null);
      this.esperaAgotada.set(false);
      this.inicioEspera = Date.now();
      void this.cargar(uuid);
    });
  }

  private async cargar(uuid: string): Promise<void> {
    try {
      const res = await firstValueFrom(this.compra.detalle(uuid));
      if (res.status !== 'success') {
        this.error.set(res.message || 'No encontramos la compra.');
        return;
      }
      const venta = res.records;
      if (venta.id_estado === VENTA_ESTADOS.CREADA) {
        await this.router.navigate(['/compra', uuid, 'checkout'], { replaceUrl: true });
        return;
      }
      this.venta.set(venta);
      if (venta.id_estado === VENTA_ESTADOS.FINALIZADA && !this.finalizadaRegistrada) {
        this.finalizadaRegistrada = true;
        this.analytics.compraFinalizada(uuid, venta.monto_final);
      }
      if (venta.id_estado === VENTA_ESTADOS.PROCESO_PAGO) this.programar(uuid);
    } catch (e) {
      this.error.set(this.auth.mensajeError(e, 'No pudimos cargar la compra. Probá de nuevo.'));
    }
  }

  private programar(uuid: string): void {
    if (Date.now() - this.inicioEspera >= MAXIMO_MS) {
      this.esperaAgotada.set(true);
      return;
    }
    this.detener();
    this.timer = setTimeout(() => void this.cargar(uuid), INTERVALO_MS);
  }

  private detener(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Vuelve a consultar el estado a pedido del comprador. */
  protected actualizar(): void {
    this.detener();
    this.inicioEspera = Date.now();
    this.esperaAgotada.set(false);
    void this.cargar(this.uuid());
  }

  protected async descargar(): Promise<void> {
    const v = this.venta();
    if (!v || this.descargando()) return;
    this.descargando.set(true);
    try {
      const blob = await firstValueFrom(this.checkout.pdf(v.uuid));
      this.guardarArchivo(blob, `entradas-${v.uuid.slice(0, 8)}.pdf`);
    } catch (e) {
      this.aviso(
        'error',
        'No pudimos generar el PDF',
        this.auth.mensajeError(e, 'Probá de nuevo.'),
      );
    } finally {
      this.descargando.set(false);
    }
  }

  /** Dispara la descarga del blob; separado para poder espiarlo en las pruebas. */
  protected guardarArchivo(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  protected async reenviar(): Promise<void> {
    const v = this.venta();
    if (!v || this.reenviando()) return;
    this.reenviando.set(true);
    try {
      const res = await firstValueFrom(this.checkout.reenviar(v.uuid));
      if (res.status === 'success')
        this.aviso(
          'success',
          'Correo enviado',
          `Te mandamos las entradas a ${v.comprador?.email ?? 'tu email'}.`,
        );
      else this.aviso('warn', 'No reenviamos el correo', res.message);
    } catch (e) {
      this.aviso('error', 'No reenviamos el correo', this.auth.mensajeError(e, 'Probá de nuevo.'));
    } finally {
      this.reenviando.set(false);
    }
  }

  /** Cierra los pagos abiertos y vuelve al checkout para elegir de nuevo. */
  protected async reintentar(): Promise<void> {
    const v = this.venta();
    if (!v || this.reintentando()) return;
    this.reintentando.set(true);
    try {
      const res = await firstValueFrom(this.checkout.reintentar(v.uuid));
      if (res.status !== 'success') {
        this.aviso('error', 'No pudimos reintentar', res.message);
        return;
      }
      await this.router.navigate(['/compra', v.uuid, 'checkout']);
    } catch (e) {
      this.aviso('error', 'No pudimos reintentar', this.auth.mensajeError(e, 'Probá de nuevo.'));
    } finally {
      this.reintentando.set(false);
    }
  }

  private aviso(
    severity: 'success' | 'info' | 'warn' | 'error',
    summary: string,
    detail: string,
  ): void {
    this.messages.add({ severity, summary, detail, life: 5000 });
  }
}
