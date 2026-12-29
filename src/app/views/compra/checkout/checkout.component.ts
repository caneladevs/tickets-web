import { CurrencyPipe, DatePipe } from '@angular/common';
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
import {
  FormArray,
  ValidatorFn,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { Textarea } from 'primeng/textarea';
import { firstValueFrom } from 'rxjs';
import { VENTA_ESTADOS } from '../../../../common/globals';
import { CuentaRegresivaComponent } from '../../../shared/components/cuenta-regresiva/cuenta-regresiva.component';
import { tomarCuponPendiente } from '../../../shared/helpers/cupon-pendiente';
import { urlImagen } from '../../../shared/helpers/imagenes';
import {
  CODIGO_CUPON_INEXISTENTE,
  CODIGO_CUPON_INVALIDO,
  CampoEntrada,
  CompletarVentaDto,
  CuotaCheckout,
  FormaPagoCheckout,
  OpcionesCheckout,
} from '../../../shared/models/checkout.model';
import { VentaWeb } from '../../../shared/models/compra.model';
import { AnalyticsService } from '../../../shared/services/analytics.service';
import { AuthService } from '../../../shared/services/auth.service';
import { CheckoutService } from '../../../shared/services/checkout.service';
import { CompraService } from '../../../shared/services/compra.service';
import { SeoService } from '../../../shared/services/seo.service';
import { ElegirBonoComponent } from './elegir-bono/elegir-bono.component';

/** Estados en los que la compra se puede seguir editando en el checkout. */
const ESTADOS_EDITABLES: number[] = [VENTA_ESTADOS.CREADA, VENTA_ESTADOS.PAGO_RECHAZADO];

const ETIQUETAS_CAMPO: Record<CampoEntrada, string> = {
  nombre: 'Nombre',
  apellido: 'Apellido',
  documento: 'Documento',
  email: 'Email',
  telefono: 'Teléfono',
};

type GrupoEntrada = FormGroup<Record<string, ReturnType<NonNullableFormBuilder['control']>>>;

/**
 * Sección que vende bonos numerados: el comprador elige el número dentro del rango, salvo que la
 * sección tenga numero_automatico (lo asigna el sistema al confirmar y no se pide).
 */
type RangoBono =
  | { numero_desde?: number | null; numero_hasta?: number | null; numero_automatico?: boolean }
  | null
  | undefined;
const tieneRangoBono = (r: RangoBono): boolean =>
  (r?.numero_desde != null || r?.numero_hasta != null) && !r?.numero_automatico;
/** "007" y "7" son el mismo bono. */
const normalizarBono = (v: unknown): string =>
  String(v ?? '')
    .trim()
    .replace(/^0+(?=\d)/, '');

/**
 * Checkout de la compra web (`compra/:uuid/checkout`): datos del comprador, datos por entrada
 * si la función los pide, envío, forma de pago con cuotas, promoción o cupón, adicionales y
 * reglamento. Cada elección se guarda con `PATCH completar`, que devuelve los montos
 * recalculados; "Pagar" manda a la pasarela o a `compra/:uuid/retorno` si no hay pasarela.
 * Reemplaza `compra/:id/checkout` de la web vieja.
 */
@Component({
  selector: 'app-checkout',
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    Button,
    Checkbox,
    Dialog,
    ElegirBonoComponent,
    InputText,
    Message,
    Skeleton,
    Textarea,
    CuentaRegresivaComponent,
  ],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutComponent {
  private readonly compra = inject(CompraService);
  private readonly checkout = inject(CheckoutService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly analytics = inject(AnalyticsService);
  private readonly seo = inject(SeoService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  /** uuid de la venta (ruta). */
  readonly uuid = input.required<string>();

  protected readonly urlImagen = urlImagen;
  protected readonly venta = signal<VentaWeb | null>(null);
  protected readonly opciones = signal<OpcionesCheckout | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  /** Guardando una elección (`completar`): bloquea los botones. */
  protected readonly guardando = signal(false);
  protected readonly pagando = signal(false);
  protected readonly errorPago = signal<string | null>(null);
  protected readonly errorCupon = signal<string | null>(null);
  protected readonly cuponAplicado = signal<string | null>(null);
  protected readonly mostrarReglamento = signal(false);

  /** Elecciones que no pasan por el formulario reactivo: cambian con un click y se guardan al toque. */
  protected readonly idFormaPago = signal<number | null>(null);
  protected readonly idCuota = signal<number | null>(null);
  protected readonly idFormaEnvio = signal<number | null>(null);
  protected readonly idPromocion = signal<number | null>(null);
  /** Promoción que el checkout aplicó solo al entrar, para avisarlo junto al radio. */
  protected readonly promocionAutomatica = signal<number | null>(null);

  protected readonly form = this.fb.group({
    comprador: this.fb.group({
      nombre: ['', [Validators.required, Validators.maxLength(100)]],
      apellido: ['', [Validators.required, Validators.maxLength(100)]],
      documento: ['', [Validators.required, Validators.maxLength(20)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      telefono: ['', Validators.maxLength(30)],
      localidad: ['', Validators.maxLength(100)],
    }),
    datos_envio: this.fb.group({
      nombre: ['', Validators.maxLength(100)],
      apellido: ['', Validators.maxLength(100)],
      direccion: ['', Validators.maxLength(200)],
      codigo_postal: ['', Validators.maxLength(10)],
      localidad: ['', Validators.maxLength(100)],
      provincia: ['', Validators.maxLength(100)],
      telefono: ['', Validators.maxLength(30)],
      email: ['', [Validators.email, Validators.maxLength(255)]],
    }),
    entradas: this.fb.array<GrupoEntrada>([]),
    codigo_cupon: ['', Validators.maxLength(50)],
    adicionales: ['', Validators.maxLength(1000)],
    reglamento_aceptado: [false],
  });

  protected readonly formaPago = computed<FormaPagoCheckout | null>(
    () => this.opciones()?.formas_pago.find((f) => f.id === this.idFormaPago()) ?? null,
  );
  protected readonly cuota = computed<CuotaCheckout | null>(
    () => this.formaPago()?.cuotas.find((c) => c.id === this.idCuota()) ?? null,
  );
  protected readonly formaEnvio = computed(
    () => this.opciones()?.formas_envio.find((f) => f.id === this.idFormaEnvio()) ?? null,
  );
  protected readonly promocion = computed(
    () => this.opciones()?.promociones.find((p) => p.id === this.idPromocion()) ?? null,
  );
  /** La forma de pago elegida ofrece más de una opción de cuotas. */
  protected readonly cuotasVisibles = computed(() => (this.formaPago()?.cuotas.length ?? 0) > 1);
  protected readonly pideDatosEnvio = computed(() => !!this.formaEnvio()?.datos_adicionales);
  protected readonly pideReglamento = computed(() => !!this.opciones()?.funcion.reglamento_acepta);
  protected readonly ocupado = computed(() => this.guardando() || this.pagando());
  /** Total que ve el comprador: el de la cuota elegida o el recalculado por la API. */
  protected readonly total = computed(() => this.cuota()?.total ?? this.venta()?.monto_final ?? 0);

  protected readonly etiquetas = ETIQUETAS_CAMPO;
  /** Alguna entrada es de una sección con bonos numerados: hay que elegir el número de cada una. */
  protected readonly hayBonos = computed(() =>
    (this.venta()?.ubicaciones ?? []).some((u) => !u.descartada && tieneRangoBono(u.seccion)),
  );
  /** Alguna entrada recibe su número de bono al confirmar la compra (sección con número automático). */
  protected readonly hayBonosAutomaticos = computed(() =>
    (this.venta()?.ubicaciones ?? []).some((u) => !u.descartada && !!u.seccion?.numero_automatico),
  );
  /** Entrada para la que está abierto el selector de números. */
  protected readonly eligiendoBono = signal<number | null>(null);
  /** Números que la API ya informó como no disponibles en esta función (normalizados). */
  private readonly bonosOcupados = signal<Set<string>>(new Set());
  private suscripcionBonos: { unsubscribe(): void } | null = null;
  /** Numeración de los pasos según qué pide la función. */
  protected readonly numeros = computed(() => {
    const o = this.opciones();
    let n = 2;
    const r = { datos: 0, envio: 0, promos: 0, pago: 0 };
    if (o?.funcion.carga_datos || this.hayBonos()) r.datos = ++n;
    if (o && o.formas_envio.length > 0) r.envio = ++n;
    r.promos = ++n;
    r.pago = ++n;
    return r;
  });

  constructor() {
    this.seo.pagina('Checkout');
    effect(() => {
      const uuid = this.uuid();
      void this.cargar(uuid);
    });
    // Los datos de envío son obligatorios solo si la forma de envío elegida los pide.
    effect(() => {
      const requeridos = this.pideDatosEnvio();
      const g = this.form.controls.datos_envio.controls;
      for (const campo of ['nombre', 'apellido', 'direccion', 'localidad', 'provincia'] as const) {
        g[campo].setValidators(
          requeridos
            ? [Validators.required, Validators.maxLength(200)]
            : [Validators.maxLength(200)],
        );
        g[campo].updateValueAndValidity({ emitEvent: false });
      }
    });
  }

  // ---------------------------------------------------------------- carga

  private async cargar(uuid: string): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const detalle = await firstValueFrom(this.compra.detalle(uuid));
      if (detalle.status !== 'success') {
        this.error.set(detalle.message || 'No encontramos la compra.');
        return;
      }
      if (!ESTADOS_EDITABLES.includes(detalle.records.id_estado)) {
        await this.router.navigate(['/compra', uuid, 'retorno'], { replaceUrl: true });
        return;
      }
      this.venta.set(detalle.records);
      const opciones = await firstValueFrom(this.checkout.opciones(uuid));
      if (opciones.status !== 'success') {
        this.error.set(opciones.message || 'No pudimos cargar las opciones de pago.');
        return;
      }
      this.opciones.set(opciones.records);
      this.precargar(detalle.records, opciones.records);
      this.analytics.iniciarCheckout(uuid);
      await this.aplicarSugerencias(detalle.records, opciones.records);
    } catch (e) {
      this.error.set(this.auth.mensajeError(e, 'No pudimos cargar la compra. Probá de nuevo.'));
    } finally {
      this.cargando.set(false);
    }
  }

  /** Lo ya guardado en la venta (o el perfil del comprador) pasa al formulario y a las elecciones. */
  private precargar(venta: VentaWeb, opciones: OpcionesCheckout): void {
    const usuario = this.auth.usuario();
    const c = venta.comprador;
    this.form.controls.comprador.patchValue({
      nombre: c?.nombre ?? usuario?.nombre ?? '',
      apellido: c?.apellido ?? usuario?.apellido ?? '',
      documento: c?.documento ?? usuario?.documento ?? '',
      email: c?.email ?? usuario?.email ?? '',
      telefono: c?.telefono ?? usuario?.celular ?? '',
      localidad: c?.localidad ?? '',
    });
    this.form.controls.reglamento_aceptado.setValue(venta.reglamento_aceptado);

    const entradas = this.form.controls.entradas;
    entradas.clear({ emitEvent: false });
    const pideDatos = opciones.funcion.carga_datos;
    const activas = venta.ubicaciones.filter((x) => !x.descartada);
    if (pideDatos || activas.some((u) => tieneRangoBono(u.seccion))) {
      // Un grupo por entrada (aunque quede vacío) para que el índice coincida con la lista.
      for (const u of activas) {
        const dato = (u.dato ?? {}) as Record<string, unknown>;
        const controles: Record<string, ReturnType<NonNullableFormBuilder['control']>> = {};
        if (pideDatos) {
          for (const campo of opciones.campos_entrada) {
            controles[campo] = this.fb.control(String(dato[campo] ?? ''), [
              Validators.required,
              Validators.maxLength(255),
            ]);
          }
        }
        if (tieneRangoBono(u.seccion)) {
          controles['numero'] = this.fb.control(
            String(dato['numero'] ?? u.numero_bono ?? ''),
            this.validadoresBono(u.seccion),
          );
        }
        entradas.push(this.fb.group(controles) as unknown as GrupoEntrada, { emitEvent: false });
      }
      this.suscripcionBonos?.unsubscribe();
      this.suscripcionBonos = entradas.valueChanges.subscribe(() => this.revalidarBonos());
    }

    const envio = venta.envio as Record<string, string | null> | null | undefined;
    if (envio) {
      this.form.controls.datos_envio.patchValue({
        nombre: envio['nombre'] ?? '',
        apellido: envio['apellido'] ?? '',
        direccion: envio['direccion'] ?? '',
        codigo_postal: envio['codigo_postal'] ?? '',
        localidad: envio['localidad'] ?? '',
        provincia: envio['provincia'] ?? '',
        telefono: envio['telefono'] ?? '',
        email: envio['email'] ?? '',
      });
    }

    const idFormaPago = venta.cuota?.forma_pago?.id ?? null;
    const forma = opciones.formas_pago.find((f) => f.id === idFormaPago) ?? null;
    this.idFormaPago.set(forma?.id ?? null);
    this.idCuota.set(this.cuotaPorDefecto(forma, venta.cuota?.cantidad ?? null));
    this.idFormaEnvio.set(
      opciones.formas_envio.find((f) => f.id === venta.forma_envio?.id)?.id ?? null,
    );
    this.cuponAplicado.set(venta.cupon?.codigo ?? null);
    this.form.controls.codigo_cupon.setValue(venta.cupon?.codigo ?? '');
    this.idPromocion.set(
      venta.cupon
        ? null
        : (opciones.promociones.find((p) => p.id === venta.promocion?.id)?.id ?? null),
    );
  }

  /**
   * Al entrar por primera vez: un cupón que llegó por link se aplica solo, y si no hay cupón ni
   * promoción elegida, se preselecciona la promoción automática que ya cumple la cantidad
   * (`promocion_sugerida`). El comprador puede quitarla después.
   */
  private async aplicarSugerencias(venta: VentaWeb, opciones: OpcionesCheckout): Promise<void> {
    if (venta.cupon || venta.promocion) {
      tomarCuponPendiente();
      return;
    }
    const cupon = tomarCuponPendiente();
    if (cupon) {
      this.form.controls.codigo_cupon.setValue(cupon);
      await this.aplicarCupon();
      if (this.cuponAplicado()) return;
    }
    const sugerida = opciones.promociones.find(
      (p) => p.id === opciones.promocion_sugerida && p.automatica,
    );
    if (!sugerida) return;
    this.idPromocion.set(sugerida.id);
    const ok = await this.aplicar(null);
    if (ok) this.promocionAutomatica.set(sugerida.id);
    else this.idPromocion.set(null);
  }

  /** La cuota de la cantidad pedida, si no la de contado (1), si no la primera. */
  private cuotaPorDefecto(forma: FormaPagoCheckout | null, cantidad: number | null): number | null {
    if (!forma || forma.cuotas.length === 0) return null;
    return (
      forma.cuotas.find((c) => c.cantidad === cantidad)?.id ??
      forma.cuotas.find((c) => c.cantidad === 1)?.id ??
      forma.cuotas[0].id
    );
  }

  // ------------------------------------------------------------ elecciones

  protected elegirFormaPago(forma: FormaPagoCheckout): void {
    if (this.ocupado() || this.idFormaPago() === forma.id) return;
    this.idFormaPago.set(forma.id);
    this.idCuota.set(this.cuotaPorDefecto(forma, 1));
    void this.aplicar();
  }

  protected sufijoCuota = sufijoCuota;

  protected elegirCuota(cuota: CuotaCheckout): void {
    if (this.ocupado() || this.idCuota() === cuota.id) return;
    this.idCuota.set(cuota.id);
    void this.aplicar();
  }

  protected elegirEnvio(id: number | null): void {
    if (this.ocupado() || this.idFormaEnvio() === id) return;
    this.idFormaEnvio.set(id);
    if (!this.pideDatosEnvio()) void this.aplicar();
  }

  protected elegirPromocion(id: number | null): void {
    if (this.ocupado() || this.idPromocion() === id) return;
    this.promocionAutomatica.set(null);
    this.idPromocion.set(id);
    if (id !== null) {
      this.cuponAplicado.set(null);
      this.form.controls.codigo_cupon.setValue('');
    }
    void this.aplicar();
  }

  protected async aplicarCupon(): Promise<void> {
    const codigo = this.form.controls.codigo_cupon.value.trim().toUpperCase();
    if (!codigo || this.ocupado()) return;
    this.errorCupon.set(null);
    this.idPromocion.set(null);
    const ok = await this.aplicar(codigo);
    if (ok) {
      this.cuponAplicado.set(codigo);
      this.aviso('success', 'Cupón aplicado', 'Actualizamos el total de tu compra.');
    }
  }

  protected quitarCupon(): void {
    if (this.ocupado()) return;
    this.cuponAplicado.set(null);
    this.errorCupon.set(null);
    this.form.controls.codigo_cupon.setValue('');
    void this.aplicar();
  }

  protected async guardarDatosEnvio(): Promise<void> {
    const g = this.form.controls.datos_envio;
    if (g.invalid) {
      g.markAllAsTouched();
      return;
    }
    await this.aplicar();
  }

  // ------------------------------------------------------------- guardado

  /** Manda todo el estado del checkout a `completar`. Devuelve true si la API lo aceptó. */
  private async aplicar(codigoCupon: string | null = this.cuponAplicado()): Promise<boolean> {
    const uuid = this.venta()?.uuid;
    if (!uuid) return false;
    this.guardando.set(true);
    this.errorPago.set(null);
    try {
      const res = await firstValueFrom(this.checkout.completar(uuid, this.armarDto(codigoCupon)));
      if (res.status !== 'success') {
        if (
          codigoCupon &&
          [CODIGO_CUPON_INEXISTENTE, CODIGO_CUPON_INVALIDO].includes(res.code ?? '')
        ) {
          this.errorCupon.set(res.message || 'El cupón no es válido.');
          this.cuponAplicado.set(null);
        } else {
          this.aviso(
            'error',
            'No pudimos guardar',
            res.message || 'Revisá los datos e intentá de nuevo.',
          );
        }
        return false;
      }
      this.venta.set(res.records);
      await this.refrescarOpciones(uuid);
      return true;
    } catch (e) {
      this.aviso('error', 'No pudimos guardar', this.auth.mensajeError(e, 'Probá de nuevo.'));
      return false;
    } finally {
      this.guardando.set(false);
    }
  }

  /** Las cuotas se calculan sobre el monto a financiar: cambia con la promoción y el envío. */
  private async refrescarOpciones(uuid: string): Promise<void> {
    const res = await firstValueFrom(this.checkout.opciones(uuid));
    if (res.status === 'success') this.opciones.set(res.records);
  }

  private armarDto(codigoCupon: string | null): CompletarVentaDto {
    const v = this.form.getRawValue();
    const limpiar = (s: string): string | null => (s.trim() ? s.trim() : null);
    const comprador = {
      nombre: limpiar(v.comprador.nombre),
      apellido: limpiar(v.comprador.apellido),
      documento: limpiar(v.comprador.documento),
      email: limpiar(v.comprador.email),
      telefono: limpiar(v.comprador.telefono),
      localidad: limpiar(v.comprador.localidad),
    };
    const entradas = this.venta()?.ubicaciones.filter((u) => !u.descartada) ?? [];
    // Los datos del asistente van planos; el número de bono viaja en `datos.numero`.
    const datos_entradas = v.entradas.length
      ? v.entradas
          .map((e, i) => {
            const { numero, ...resto } = e as Record<string, unknown>;
            return {
              uuid_venta_ubicacion: entradas[i]?.uuid ?? '',
              ...Object.fromEntries(
                Object.entries(resto).map(([k, val]) => [k, limpiar(String(val ?? ''))]),
              ),
              ...(numero !== undefined ? { datos: { numero: normalizarBono(numero) } } : {}),
            };
          })
          .filter((d) => Object.keys(d).length > 1)
      : null;
    const adicionales = this.opciones()?.funcion.adicionales
      ? limpiar(v.adicionales)
        ? { observaciones: v.adicionales.trim() }
        : null
      : undefined;
    return {
      id_forma_pago: this.idFormaPago() ?? undefined,
      id_cuota: this.idCuota(),
      id_forma_envio: this.idFormaEnvio(),
      id_promocion: codigoCupon ? null : this.idPromocion(),
      codigo_cupon: codigoCupon,
      comprador,
      datos_envio: this.pideDatosEnvio()
        ? {
            nombre: limpiar(v.datos_envio.nombre),
            apellido: limpiar(v.datos_envio.apellido),
            direccion: limpiar(v.datos_envio.direccion),
            codigo_postal: limpiar(v.datos_envio.codigo_postal),
            localidad: limpiar(v.datos_envio.localidad),
            provincia: limpiar(v.datos_envio.provincia),
            telefono: limpiar(v.datos_envio.telefono),
            email: limpiar(v.datos_envio.email),
          }
        : null,
      datos_entradas,
      adicionales,
      reglamento_aceptado: v.reglamento_aceptado,
    };
  }

  // ----------------------------------------------------------------- pago

  protected async pagar(): Promise<void> {
    if (this.ocupado()) return;
    this.errorPago.set(null);
    this.form.markAllAsTouched();
    if (this.form.controls.comprador.invalid) {
      this.errorPago.set('Completá tus datos antes de pagar.');
      return;
    }
    if (this.form.controls.entradas.invalid) {
      this.errorPago.set('Completá los datos de cada entrada.');
      return;
    }
    if (this.pideDatosEnvio() && this.form.controls.datos_envio.invalid) {
      this.errorPago.set('Completá los datos de entrega.');
      return;
    }
    if (!this.idFormaPago()) {
      this.errorPago.set('Elegí una forma de pago.');
      return;
    }
    if (this.pideReglamento() && !this.form.controls.reglamento_aceptado.value) {
      this.errorPago.set('Tenés que aceptar el reglamento para continuar.');
      return;
    }
    const uuid = this.venta()!.uuid;
    const guardado = await this.aplicar();
    if (!guardado) return;
    this.pagando.set(true);
    try {
      const res = await firstValueFrom(
        this.checkout.pagar(uuid, { id_forma_pago: this.idFormaPago()!, id_cuota: this.idCuota() }),
      );
      if (res.status !== 'success') {
        this.errorPago.set(res.message || 'No pudimos iniciar el pago.');
        return;
      }
      if (res.records.url_checkout) {
        this.irA(res.records.url_checkout);
        return;
      }
      await this.router.navigate(['/compra', uuid, 'retorno']);
    } catch (e) {
      this.errorPago.set(this.auth.mensajeError(e, 'No pudimos iniciar el pago. Probá de nuevo.'));
    } finally {
      this.pagando.set(false);
    }
  }

  /** Redirección a la pasarela: separado para poder espiarlo en las pruebas. */
  protected irA(url: string): void {
    window.location.assign(url);
  }

  protected cancelar(): void {
    const venta = this.venta();
    if (!venta || this.ocupado()) return;
    this.confirmation.confirm({
      header: 'Cancelar la compra',
      message: 'Se liberan las entradas reservadas. ¿Querés cancelar?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí, cancelar',
      rejectLabel: 'Volver',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => void this.confirmarCancelacion(venta),
    });
  }

  private async confirmarCancelacion(venta: VentaWeb): Promise<void> {
    try {
      const res = await firstValueFrom(this.compra.cancelar(venta.uuid));
      if (res.status !== 'success') {
        this.aviso('error', 'No pudimos cancelar', res.message);
        return;
      }
      this.aviso('info', 'Compra cancelada', 'Liberamos las entradas.');
      await this.router.navigate(venta.evento?.enlace ? ['/evento', venta.evento.enlace] : ['/']);
    } catch (e) {
      this.aviso('error', 'No pudimos cancelar', this.auth.mensajeError(e, 'Probá de nuevo.'));
    }
  }

  /** Se venció la reserva: la API ya liberó (o va a liberar) las entradas. */
  protected async vencida(): Promise<void> {
    if (this.pagando()) return;
    this.aviso('warn', 'Se agotó el tiempo', 'Volvé a elegir tus entradas.', 6000);
    const enlace = this.venta()?.evento?.enlace;
    await this.router.navigate(enlace ? ['/evento', enlace] : ['/'], { replaceUrl: true });
  }

  // -------------------------------------------------------------- helpers

  protected invalido(control: { invalid: boolean; touched: boolean; dirty: boolean }): boolean {
    return control.invalid && (control.touched || control.dirty);
  }

  protected grupoEntrada(i: number): GrupoEntrada {
    return (this.form.controls.entradas as FormArray<GrupoEntrada>).at(i);
  }

  protected campoEntrada(i: number, campo: string) {
    return this.grupoEntrada(i)?.controls[campo];
  }

  /** El grupo de la entrada tiene algo que completar (datos del asistente o número de bono). */
  protected tieneCampos(i: number): boolean {
    return Object.keys(this.grupoEntrada(i)?.controls ?? {}).length > 0;
  }

  /** "entre 1 y 1000", "desde 4001", "hasta 3000". */
  protected rangoBono(u: { seccion: RangoBono }): string {
    const desde = u.seccion?.numero_desde ?? null;
    const hasta = u.seccion?.numero_hasta ?? null;
    if (desde != null && hasta != null) return `entre ${desde} y ${hasta}`;
    if (desde != null) return `desde ${desde}`;
    return `hasta ${hasta}`;
  }

  /**
   * Al salir del campo: pregunta a la API si el número está vendido o reservado. La respuesta
   * se guarda y la valida un validador, así el error no se pierde al redibujar. El guardado final
   * lo vuelve a controlar con bloqueo en la base.
   */
  protected verificarBono(i: number): void {
    const control = this.campoEntrada(i, 'numero');
    const uuid = this.venta()?.uuid;
    const seccion = this.entradasActivas()[i]?.seccion?.uuid;
    const numero = normalizarBono(control?.value);
    if (!control || !uuid || !seccion || !numero) return;
    if (control.hasError('pattern') || control.hasError('min') || control.hasError('max')) return;
    this.checkout.numeroBono(uuid, numero, seccion).subscribe({
      next: (res) => {
        if (res.records && !res.records.disponible && res.records.en_rango) {
          this.bonosOcupados.update((s) => new Set(s).add(numero));
          control.updateValueAndValidity();
        }
      },
      error: () => undefined,
    });
  }

  /** Entradas en el mismo orden que los grupos del formulario. */
  protected readonly entradasActivas = computed(() =>
    (this.venta()?.ubicaciones ?? []).filter((u) => !u.descartada),
  );

  /** El selector necesita saber dónde empieza y termina la sección. */
  protected puedeVerBonos(u: { seccion: RangoBono }): boolean {
    return u.seccion?.numero_desde != null && u.seccion.numero_hasta != null;
  }

  protected bonoActual(i: number): number | null {
    return Number(normalizarBono(this.campoEntrada(i, 'numero')?.value)) || null;
  }

  /** Números puestos en las otras entradas de la compra. */
  protected bonosDeOtras(i: number): number[] {
    return this.entradasActivas()
      .map((_, j) => (j === i ? null : this.bonoActual(j)))
      .filter((n) => n !== null);
  }

  protected ponerBono(i: number, numero: number): void {
    const control = this.campoEntrada(i, 'numero');
    // Recién salió de la lista de libres: si antes figuraba ocupado, se liberó.
    this.bonosOcupados.update((s) => new Set([...s].filter((n) => n !== String(numero))));
    control?.setValue(String(numero));
    control?.markAsDirty();
    control?.markAsTouched();
    this.eligiendoBono.set(null);
  }

  private validadoresBono(rango: RangoBono): ValidatorFn[] {
    const v: ValidatorFn[] = [Validators.required, Validators.pattern(/^\d{1,20}$/)];
    if (rango?.numero_desde != null) v.push(Validators.min(rango.numero_desde));
    if (rango?.numero_hasta != null) v.push(Validators.max(rango.numero_hasta));
    // repetido dentro de la compra
    v.push((c) => {
      const n = normalizarBono(c.value);
      if (!n) return null;
      const otros = this.form.controls.entradas.controls
        .map((g) => g.controls['numero'])
        .filter((otro) => otro && otro !== c)
        .map((otro) => normalizarBono(otro.value));
      return otros.includes(n) ? { duplicado: true } : null;
    });
    // vendido o reservado (lo informó la API)
    v.push((c) =>
      this.bonosOcupados().has(normalizarBono(c.value)) ? { noDisponible: true } : null,
    );
    return v;
  }

  /** Un número cambió: los demás revisan si quedaron repetidos. */
  private revalidarBonos(): void {
    for (const g of this.form.controls.entradas.controls) {
      g.controls['numero']?.updateValueAndValidity({ emitEvent: false });
    }
  }

  private aviso(
    severity: 'success' | 'info' | 'warn' | 'error',
    summary: string,
    detail: string,
    life = 4000,
  ): void {
    this.messages.add({ severity, summary, detail, life });
  }
}

/**
 * Lo que sigue a "N cuotas de $X" en el selector y en el resumen: " sin interés", " (recargo 10%)"
 * o " (con interés)" cuando el recargo es un importe fijo. Vacío para un pago.
 */
export function sufijoCuota(cuota: CuotaCheckout): string {
  if (cuota.cantidad <= 1) return '';
  if (cuota.sin_interes) return ' sin interés';
  if (cuota.recargo_porcentaje !== null && cuota.recargo_porcentaje !== undefined) {
    const valor = Number.isInteger(cuota.recargo_porcentaje)
      ? String(cuota.recargo_porcentaje)
      : cuota.recargo_porcentaje.toFixed(2).replace('.', ',');
    return ` (recargo ${valor}%)`;
  }
  return ' (con interés)';
}
