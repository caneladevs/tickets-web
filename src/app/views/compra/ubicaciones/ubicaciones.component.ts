import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { firstValueFrom } from 'rxjs';
import { CuentaRegresivaComponent } from '../../../shared/components/cuenta-regresiva/cuenta-regresiva.component';
import { MapaButacasComponent } from '../../../shared/components/mapa-butacas/mapa-butacas.component';
import { ApiResponse } from '../../../shared/models/api-response.model';
import { verCuponPendiente } from '../../../shared/helpers/cupon-pendiente';
import { fechaCorta } from '../../../shared/helpers/fecha-corta';
import {
  CODIGO_CANTIDAD_MAXIMA,
  CODIGO_CANTIDAD_MINIMA,
  CODIGO_SECCION_OCULTA,
  CODIGO_SIN_BUTACAS_JUNTAS,
  CODIGO_SIN_DISPONIBILIDAD,
  CODIGO_UBICACION_OCUPADA,
  CODIGO_VENTA_CERRADA,
  CODIGO_VENTA_EN_CURSO,
  CODIGO_VENTA_NO_ABIERTA,
  MapaSeccionPublico,
  ReservaDto,
  VentaWeb,
} from '../../../shared/models/compra.model';
import {
  CODIGO_LISTA_ESPERA_YA_ANOTADO,
  CODIGO_SECCION_CON_CUPO,
  ListaEsperaWeb,
} from '../../../shared/models/lista-espera.model';
import { PromocionPublica, SeccionPublica } from '../../../shared/models/publico.model';
import { AnalyticsService } from '../../../shared/services/analytics.service';
import { CompraService } from '../../../shared/services/compra.service';
import { ListaEsperaService } from '../../../shared/services/lista-espera.service';
import { PublicoService } from '../../../shared/services/publico.service';
import { SeoService } from '../../../shared/services/seo.service';

/** Tamaños de butaca por nivel de zoom (px); el del medio es el inicial en móvil. */
const ZOOMS = [20, 24, 28, 34, 40];

/** Tope del selector de cantidad al anotarse en lista de espera cuando la sección no tiene máximo. */
const MAX_LISTA_ESPERA = 10;

/**
 * Elegí tus entradas: paso 1 la sección (precio y disponibilidad), paso 2 la
 * cantidad (en las numeradas el sistema elige los mejores lugares) o las butacas en el mapa, y "Reservar" crea la venta (`POST tic-venta/web`) y
 * sigue al checkout. En una sección general agotada ofrece anotarse en la lista de espera
 * (TIC-74). Reemplaza `compra/:id_evento/ubicacion/:id_funcion/:id_seccion` y `ubicacion-mapa` de
 * la web vieja.
 */
@Component({
  selector: 'app-ubicaciones',
  imports: [
    CurrencyPipe,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    SkeletonModule,
    CuentaRegresivaComponent,
    MapaButacasComponent,
  ],
  templateUrl: './ubicaciones.component.html',
  styleUrl: './ubicaciones.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UbicacionesComponent {
  /** uuid de la función (ruta `compra/:uuidFuncion/ubicaciones`). */
  readonly uuidFuncion = input.required<string>();

  private readonly publico = inject(PublicoService);
  private readonly compra = inject(CompraService);
  private readonly listaEspera = inject(ListaEsperaService);
  private readonly analytics = inject(AnalyticsService);
  private readonly seo = inject(SeoService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);

  // ------------------------------------------------------------ paso 1: secciones
  protected readonly secciones = signal<SeccionPublica[] | null>(null);
  protected readonly errorSecciones = signal<string | null>(null);
  protected readonly seccion = signal<SeccionPublica | null>(null);

  // ------------------------------------------------------------ paso 2: butacas o cantidad
  protected readonly mapa = signal<MapaSeccionPublico | null>(null);
  protected readonly cargandoMapa = signal(false);
  protected readonly seleccionadas = signal<string[]>([]);
  protected readonly cantidad = signal(1);
  /** Sección numerada: el sistema elige los mejores lugares juntos, o el comprador en el mapa. */
  protected readonly modo = signal<'auto' | 'mapa'>('auto');
  /** No quedan todas juntas: ofrece aceptar separadas o elegir en el mapa. */
  protected readonly dialogoSeparadas = signal(false);
  protected readonly nivelZoom = signal(1);
  protected readonly reservando = signal(false);

  // ------------------------------------------------------------ compra en curso (409)
  protected readonly enCurso = signal<VentaWeb | null>(null);
  protected readonly dialogoEnCurso = signal(false);
  protected readonly cancelando = signal(false);

  // ------------------------------------------------------------ lista de espera (secciones generales agotadas)
  /** Anotaciones vigentes del comprador (en espera o avisado), para marcar la sección en la lista. */
  protected readonly misListas = signal<ListaEsperaWeb[]>([]);
  protected readonly dialogoListaEspera = signal(false);
  protected readonly seccionListaEspera = signal<SeccionPublica | null>(null);
  protected readonly cantidadListaEspera = signal(1);
  protected readonly anotando = signal(false);
  protected readonly maxListaEspera = computed(() => {
    const s = this.seccionListaEspera();
    return s?.cantidad_max ? s.cantidad_max : MAX_LISTA_ESPERA;
  });

  protected readonly zooms = ZOOMS;
  protected readonly sizeButaca = computed(() => ZOOMS[this.nivelZoom()]);

  /** Máximo de butacas a elegir: `cantidad_max` efectivo de la sección (null o 0 = sin límite). */
  protected readonly maxSeleccion = computed<number | null>(() => {
    const s = this.seccion();
    return s?.cantidad_max ? s.cantidad_max : null;
  });
  /** Mínimo por compra de la sección (función + sección); 1 si no hay. */
  protected readonly minCantidad = computed(() => Math.max(1, this.seccion()?.cantidad_min ?? 1));
  /** Máximo del selector de cantidad: el menor entre el límite y lo disponible. */
  protected readonly maxCantidad = computed(() => {
    const s = this.seccion();
    if (!s) return 1;
    const limite = s.cantidad_max ? s.cantidad_max : s.disponibles;
    return Math.max(1, Math.min(limite, s.disponibles));
  });
  /** "Mínimo N / Máximo M por compra" según los límites efectivos de la sección. */
  protected readonly textoLimites = computed(() => {
    const s = this.seccion();
    if (!s) return '';
    const partes: string[] = [];
    if (s.cantidad_min && s.cantidad_min > 1) partes.push(`Mínimo ${s.cantidad_min}`);
    if (s.cantidad_max) partes.push(`Máximo ${s.cantidad_max}`);
    return partes.length
      ? `${partes.join(' / ')} por compra`
      : `Hasta ${this.maxCantidad()} por compra`;
  });
  /** Faltan entradas para llegar al mínimo por compra de la sección (numeradas). */
  protected readonly bajoMinimo = computed(() => {
    const s = this.seccion();
    return !!s && this.entradas() > 0 && this.entradas() < (s.cantidad_min ?? 1);
  });
  /** El comprador elige butacas en el mapa; si no, solo indica la cantidad. */
  protected readonly eligeEnMapa = computed(
    () => !!this.seccion()?.tiene_ubicacion && this.modo() === 'mapa',
  );
  protected readonly entradas = computed(() => {
    if (!this.seccion()) return 0;
    return this.eligeEnMapa() ? this.seleccionadas().length : this.cantidad();
  });
  protected readonly total = computed(() => {
    const s = this.seccion();
    return s ? this.entradas() * s.precio.total : 0;
  });
  protected readonly puedeReservar = computed(
    () => !!this.seccion() && this.entradas() > 0 && !this.bajoMinimo() && !this.reservando(),
  );

  // ------------------------------------------------------------ promociones abiertas
  protected readonly promociones = signal<PromocionPublica[]>([]);
  /** La automática que pide menos entradas: guía al comprador mientras elige. */
  protected readonly promocion = computed<PromocionPublica | null>(
    () =>
      [...this.promociones()]
        .filter((p) => p.automatica)
        .sort((a, b) => a.cantidad_minima - b.cantidad_minima)[0] ?? null,
  );
  /** Aviso según la cantidad elegida: cuántas faltan para la promo, o que ya aplica. */
  protected readonly avisoPromo = computed<{ texto: string; aplica: boolean } | null>(() => {
    const p = this.promocion();
    if (!p || !this.seccion()) return null;
    const n = this.entradas();
    if (n < p.cantidad_minima) {
      const faltan = p.cantidad_minima - n;
      return {
        aplica: false,
        texto: `Agregá ${faltan} entrada${faltan === 1 ? '' : 's'} más para el ${p.nombre} (${p.texto}).`,
      };
    }
    const resto = p.cantidad_multiplo > 1 ? n % p.cantidad_multiplo : 0;
    if (resto > 0) {
      const faltan = p.cantidad_multiplo - resto;
      return {
        aplica: true,
        texto: `${p.nombre} aplicado a ${n - resto} entradas. Agregá ${faltan} más para que aplique a todas.`,
      };
    }
    return { aplica: true, texto: `${p.nombre} aplicado: ${p.texto}.` };
  });

  constructor() {
    this.seo.pagina('Elegí tus entradas');
    effect(() => {
      const uuid = this.uuidFuncion();
      this.reiniciar();
      this.cargarSecciones(uuid);
      this.cargarPromociones(uuid);
      this.cargarMisListas();
    });
  }

  private cargarMisListas() {
    this.listaEspera.mias().subscribe({
      next: (res) => {
        if (res.status === 'success') this.misListas.set(res.records ?? []);
      },
      error: () => this.misListas.set([]),
    });
  }

  private cargarPromociones(uuidFuncion: string) {
    this.promociones.set([]);
    this.publico.promocionesFuncion(uuidFuncion).subscribe({
      next: (res) => {
        if (res.status === 'success') this.promociones.set(res.records ?? []);
      },
      error: () => this.promociones.set([]),
    });
  }

  private reiniciar() {
    this.secciones.set(null);
    this.errorSecciones.set(null);
    this.seccion.set(null);
    this.mapa.set(null);
    this.seleccionadas.set([]);
    this.cantidad.set(1);
  }

  /** Con el cupón pendiente (link `?cupon=`) la API incluye la sección oculta que ese cupón desbloquea. */
  private cargarSecciones(uuidFuncion: string) {
    this.publico.seccionesFuncion(uuidFuncion, verCuponPendiente()).subscribe({
      next: (res) => {
        if (res.status === 'success') this.secciones.set(res.records ?? []);
        else this.errorSecciones.set(res.message || 'No se pudo cargar la función.');
      },
      error: () => this.errorSecciones.set('No se pudo cargar la función.'),
    });
  }

  protected elegirSeccion(s: SeccionPublica) {
    if (!s.disponible) return;
    this.seccion.set(s);
    this.seleccionadas.set([]);
    // arranca en el mínimo por compra, sin pasar lo disponible ni el máximo
    this.cantidad.set(Math.min(Math.max(1, s.cantidad_min ?? 1), this.maxCantidad()));
    this.modo.set('auto');
    this.mapa.set(null);
  }

  protected elegirModo(modo: 'auto' | 'mapa') {
    const s = this.seccion();
    if (!s || this.modo() === modo) return;
    this.modo.set(modo);
    this.seleccionadas.set([]);
    if (modo === 'mapa') this.cargarMapa(s);
  }

  protected pasarAlMapa() {
    this.dialogoSeparadas.set(false);
    this.elegirModo('mapa');
  }

  protected async aceptarSeparadas() {
    this.dialogoSeparadas.set(false);
    await this.reservar(true);
  }

  /** Texto de estado de una sección que no se puede elegir: próximamente, cerrada o agotada. */
  protected estadoSeccion(s: SeccionPublica): string {
    if (s.estado_venta === 'proximamente')
      return s.venta_desde ? `Próximamente desde ${fechaCorta(s.venta_desde)}` : 'Próximamente';
    if (s.estado_venta === 'cerrada') return 'Venta cerrada';
    return 'Agotada';
  }

  /** Sin cupo (no "próximamente" ni "cerrada") y sin butacas: se puede pedir aviso si se libera. */
  protected admiteListaEspera(s: SeccionPublica): boolean {
    return (
      !s.disponible &&
      !s.tiene_ubicacion &&
      s.estado_venta !== 'proximamente' &&
      s.estado_venta !== 'cerrada'
    );
  }

  /** La anotación vigente del comprador en esa sección de esta función, si la hay. */
  protected anotacionEn(s: SeccionPublica): ListaEsperaWeb | null {
    return (
      this.misListas().find(
        (l) => l.seccion?.uuid === s.uuid && l.funcion?.uuid === this.uuidFuncion(),
      ) ?? null
    );
  }

  protected abrirListaEspera(s: SeccionPublica) {
    this.seccionListaEspera.set(s);
    this.cantidadListaEspera.set(Math.min(Math.max(1, s.cantidad_min ?? 1), this.maxListaEspera()));
    this.dialogoListaEspera.set(true);
  }

  protected async anotarme() {
    const s = this.seccionListaEspera();
    if (!s || this.anotando()) return;
    this.anotando.set(true);
    try {
      const res = await firstValueFrom(
        this.listaEspera.anotar({
          uuid_funcion: this.uuidFuncion(),
          uuid_seccion: s.uuid,
          cantidad: this.cantidadListaEspera(),
        }),
      );
      if (res.status === 'success') {
        this.dialogoListaEspera.set(false);
        this.misListas.update((lista) => [res.records, ...lista]);
        this.avisar(
          'Te anotamos en la lista de espera',
          'Si se libera cupo te mandamos un correo con un link para comprar.',
          'info',
        );
        return;
      }
      if (res.code === CODIGO_SECCION_CON_CUPO) {
        // Se liberó cupo mientras tanto: que compre directamente.
        this.dialogoListaEspera.set(false);
        this.avisar('Hay lugares disponibles', res.message, 'info');
        this.cargarSecciones(this.uuidFuncion());
        return;
      }
      if (res.code === CODIGO_LISTA_ESPERA_YA_ANOTADO) {
        this.dialogoListaEspera.set(false);
        this.cargarMisListas();
      }
      this.avisar('No pudimos anotarte', res.message || 'Probá de nuevo en unos segundos.');
    } catch {
      this.avisar('No pudimos anotarte', 'Probá de nuevo en unos segundos.');
    } finally {
      this.anotando.set(false);
    }
  }

  protected volverASecciones() {
    this.seccion.set(null);
    this.mapa.set(null);
    this.seleccionadas.set([]);
  }

  private cargarMapa(s: SeccionPublica, actualizado = false) {
    this.cargandoMapa.set(true);
    this.mapa.set(null);
    this.compra.mapaSeccion(this.uuidFuncion(), s.uuid, { actualizado }).subscribe({
      next: (res) => {
        this.cargandoMapa.set(false);
        if (res.status === 'success') this.mapa.set(res.records);
        else this.avisar('No se pudo cargar el mapa', res.message);
      },
      error: () => {
        this.cargandoMapa.set(false);
        this.avisar('No se pudo cargar el mapa', 'Probá de nuevo en unos segundos.');
      },
    });
  }

  protected zoom(delta: number) {
    this.nivelZoom.update((n) => Math.min(ZOOMS.length - 1, Math.max(0, n + delta)));
  }

  /** Arma el pedido con lo elegido; null si no hay nada que reservar. */
  protected armarReserva(permitirSeparadas = false): ReservaDto | null {
    const s = this.seccion();
    if (!s || this.entradas() === 0) return null;
    const dto: ReservaDto = { uuid_funcion: this.uuidFuncion(), uuid_seccion: s.uuid };
    if (this.eligeEnMapa()) dto.uuids_ubicacion = [...this.seleccionadas()];
    else dto.cantidad = this.cantidad();
    if (permitirSeparadas) dto.permitir_separadas = true;
    const cupon = verCuponPendiente();
    if (cupon) dto.codigo_cupon = cupon;
    return dto;
  }

  protected async reservar(permitirSeparadas = false) {
    const dto = this.armarReserva(permitirSeparadas);
    if (!dto || this.reservando()) return;
    this.reservando.set(true);
    try {
      const res = await firstValueFrom(this.compra.reservar(dto));
      if (res.status === 'success') {
        this.analytics.seleccionarUbicaciones(this.uuidFuncion(), this.entradas());
        await this.router.navigate(['/compra', res.records.uuid, 'checkout']);
        return;
      }
      await this.manejarError(res);
    } catch {
      this.avisar('No se pudo reservar', 'Probá de nuevo en unos segundos.');
    } finally {
      this.reservando.set(false);
    }
  }

  private async manejarError(res: ApiResponse<unknown>) {
    switch (res.code) {
      case CODIGO_VENTA_EN_CURSO:
        await this.abrirEnCurso(res.datos?.uuid as string | undefined);
        return;
      case CODIGO_SIN_BUTACAS_JUNTAS:
        this.dialogoSeparadas.set(true);
        return;
      case CODIGO_UBICACION_OCUPADA:
      case CODIGO_SIN_DISPONIBILIDAD: {
        this.avisar(
          res.code === CODIGO_UBICACION_OCUPADA ? 'Butaca ocupada' : 'Sin disponibilidad',
          res.message || 'Alguien se adelantó. Elegí otras ubicaciones.',
        );
        this.seleccionadas.set([]);
        const s = this.seccion();
        if (s && this.eligeEnMapa()) this.cargarMapa(s, true);
        this.cargarSecciones(this.uuidFuncion());
        return;
      }
      case CODIGO_CANTIDAD_MINIMA:
      case CODIGO_CANTIDAD_MAXIMA:
        this.avisar('Revisá la cantidad', res.message || 'La cantidad elegida no está permitida.');
        return;
      case CODIGO_VENTA_NO_ABIERTA:
      case CODIGO_VENTA_CERRADA:
      case CODIGO_SECCION_OCULTA:
        this.avisar(
          'Sección no disponible',
          res.message || 'La sección no está a la venta en este momento.',
        );
        this.volverASecciones();
        this.cargarSecciones(this.uuidFuncion());
        return;
      default:
        this.avisar('No se pudo reservar', res.message || 'Revisá lo elegido e intentá de nuevo.');
    }
  }

  /** 409 VENTA_EN_CURSO: muestra la compra en curso con su vencimiento y las dos salidas. */
  private async abrirEnCurso(uuid: string | undefined) {
    let venta: VentaWeb | null = null;
    try {
      const res = await firstValueFrom(this.compra.activa());
      if (res.status === 'success') venta = res.records;
    } catch {
      venta = null;
    }
    if (!venta && uuid) venta = { uuid } as VentaWeb;
    this.enCurso.set(venta);
    this.dialogoEnCurso.set(true);
  }

  protected continuarEnCurso() {
    const venta = this.enCurso();
    if (!venta) return;
    this.dialogoEnCurso.set(false);
    void this.router.navigate(['/compra', venta.uuid, 'checkout']);
  }

  protected async cancelarYReintentar() {
    const venta = this.enCurso();
    if (!venta || this.cancelando()) return;
    this.cancelando.set(true);
    try {
      const res = await firstValueFrom(this.compra.cancelar(venta.uuid));
      if (res.status !== 'success') {
        this.avisar('No se pudo cancelar', res.message);
        return;
      }
      this.dialogoEnCurso.set(false);
      this.enCurso.set(null);
      await this.reservar();
    } catch {
      this.avisar('No se pudo cancelar', 'Probá de nuevo en unos segundos.');
    } finally {
      this.cancelando.set(false);
    }
  }

  protected onEnCursoVencida() {
    // Venció mientras el diálogo estaba abierto: el backend ya la liberó o la va a liberar.
    this.dialogoEnCurso.set(false);
    this.enCurso.set(null);
    this.avisar('La compra anterior venció', 'Ya podés reservar de nuevo.', 'info');
  }

  private avisar(summary: string, detail: string, severity: 'warn' | 'error' | 'info' = 'warn') {
    this.messageService.add({ severity, summary, detail, life: 4000 });
  }
}
