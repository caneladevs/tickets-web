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
import { ApiResponse } from '../../../shared/models/api-response.model';
import { CODIGO_VENTA_EN_CURSO, VentaReservada } from '../../../shared/models/compra.model';
import {
  AvisoListaEspera,
  CODIGO_LISTA_ESPERA_TOKEN_INVALIDO,
} from '../../../shared/models/lista-espera.model';
import { AuthService } from '../../../shared/services/auth.service';
import { CompraService } from '../../../shared/services/compra.service';
import { ListaEsperaService } from '../../../shared/services/lista-espera.service';
import { SeoService } from '../../../shared/services/seo.service';

/** Cómo se muestra el aviso según lo que diga la API. */
export type VistaAviso = 'cargando' | 'vigente' | 'vencido' | 'comprado' | 'error';

/**
 * Link del correo de aviso de la lista de espera (`compra/lista-espera/:token`). Valida el token
 * y, si el aviso sigue vigente, crea la venta con el cupo apartado (`token_lista_espera`) y sigue al
 * checkout; si ya reservó con él, lo lleva a esa compra; si venció o ya compró, lo explica.
 */
@Component({
  selector: 'app-lista-espera-token',
  imports: [RouterLink, ButtonModule, Skeleton],
  templateUrl: './lista-espera-token.component.html',
  styleUrl: './lista-espera-token.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaEsperaTokenComponent {
  private readonly listaEspera = inject(ListaEsperaService);
  private readonly compra = inject(CompraService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly seo = inject(SeoService);

  /** Token del aviso (ruta). */
  readonly token = input.required<string>();

  protected readonly aviso = signal<AvisoListaEspera | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly reservando = signal(false);
  /** Compra en curso de otra cosa (409 VENTA_EN_CURSO): se ofrece ir a terminarla. */
  protected readonly ventaEnCurso = signal<string | null>(null);

  protected readonly vista = computed<VistaAviso>(() => {
    if (this.error()) return 'error';
    const a = this.aviso();
    if (!a) return 'cargando';
    if (a.compro) return 'comprado';
    return a.vigente ? 'vigente' : 'vencido';
  });

  protected readonly enlaceEvento = computed(() => this.aviso()?.funcion?.evento?.enlace ?? null);

  constructor() {
    this.seo.pagina('Se liberaron lugares');
    effect(() => void this.cargar(this.token()));
  }

  private async cargar(token: string) {
    this.aviso.set(null);
    this.error.set(null);
    try {
      const res = await firstValueFrom(this.listaEspera.porToken(token));
      if (res.status !== 'success') {
        this.error.set(res.message || 'El aviso no existe o no es de tu cuenta.');
        return;
      }
      // Ya reservó con este aviso y la compra sigue viva: directo al checkout.
      if (res.records.venta_uuid) {
        await this.router.navigate(['/compra', res.records.venta_uuid, 'checkout']);
        return;
      }
      this.aviso.set(res.records);
    } catch (err: unknown) {
      this.error.set(this.auth.mensajeError(err, 'El aviso no existe o no es de tu cuenta.'));
    }
  }

  protected async comprar() {
    const a = this.aviso();
    if (!a?.funcion || !a.seccion || this.reservando()) return;
    this.reservando.set(true);
    try {
      const res: ApiResponse<VentaReservada> = await firstValueFrom(
        this.compra.reservar({
          uuid_funcion: a.funcion.uuid,
          uuid_seccion: a.seccion.uuid,
          cantidad: a.cantidad,
          token_lista_espera: this.token(),
        }),
      );
      if (res.status === 'success') {
        await this.router.navigate(['/compra', res.records.uuid, 'checkout']);
        return;
      }
      if (res.code === CODIGO_VENTA_EN_CURSO) {
        this.ventaEnCurso.set((res.datos?.uuid as string | undefined) ?? null);
        this.messages.add({
          severity: 'warn',
          summary: 'Ya tenés una compra en curso',
          detail: 'Terminala o cancelala y volvé a entrar por el link del correo.',
          life: 6000,
        });
        return;
      }
      if (res.code === CODIGO_LISTA_ESPERA_TOKEN_INVALIDO) {
        // Venció o se usó entre que se abrió la página y se tocó el botón.
        await this.cargar(this.token());
      }
      this.messages.add({
        severity: 'warn',
        summary: 'No se pudo reservar',
        detail: res.message || 'Probá de nuevo en unos segundos.',
        life: 5000,
      });
    } catch {
      this.messages.add({
        severity: 'error',
        summary: 'No se pudo reservar',
        detail: 'Probá de nuevo en unos segundos.',
        life: 5000,
      });
    } finally {
      this.reservando.set(false);
    }
  }

  protected irACompraEnCurso() {
    const uuid = this.ventaEnCurso();
    if (uuid) void this.router.navigate(['/compra', uuid, 'checkout']);
    else void this.router.navigate(['/mi-perfil/compras']);
  }
}
