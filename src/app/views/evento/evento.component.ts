import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { AccordionModule } from 'primeng/accordion';
import { ButtonModule } from 'primeng/button';
import { ImageModule } from 'primeng/image';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { guardarCuponPendiente, verCuponPendiente } from '../../shared/helpers/cupon-pendiente';
import { fechaCorta } from '../../shared/helpers/fecha-corta';
import {
  alFallarImagen,
  srcsetImagen,
  urlImagen,
  urlImagenAncho,
} from '../../shared/helpers/imagenes';
import { CuotaOfrecida, EventoPublico, FuncionPublica } from '../../shared/models/publico.model';
import { BrandService } from '../../shared/services/brand.service';
import { PublicoService } from '../../shared/services/publico.service';
import { SeoService } from '../../shared/services/seo.service';

/** Red social o enlace del evento, con su ícono. */
interface EnlaceRed {
  clave: string;
  url: string;
  icono: string;
  titulo: string;
}

const ICONOS_REDES: Record<string, { icono: string; titulo: string }> = {
  facebook: { icono: 'pi pi-facebook', titulo: 'Facebook' },
  instagram: { icono: 'pi pi-instagram', titulo: 'Instagram' },
  twitter: { icono: 'pi pi-twitter', titulo: 'X (Twitter)' },
  tiktok: { icono: 'pi pi-video', titulo: 'TikTok' },
  youtube: { icono: 'pi pi-youtube', titulo: 'YouTube' },
  web: { icono: 'pi pi-globe', titulo: 'Sitio web' },
};

/**
 * Ficha pública del evento por `enlace`: encabezado, funciones con fecha, lugar y disponibilidad,
 * descripción, galería, video, redes y condiciones. "Comprar" lleva a la selección de sección de la
 * función elegida (`/compra/:uuidFuncion/ubicaciones`).
 */
@Component({
  selector: 'app-evento',
  imports: [
    RouterLink,
    DatePipe,
    ButtonModule,
    TagModule,
    SkeletonModule,
    AccordionModule,
    ImageModule,
  ],
  templateUrl: './evento.component.html',
  styleUrl: './evento.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventoComponent {
  /** Slug del evento (`withComponentInputBinding`). */
  readonly enlace = input.required<string>();
  /** `?cupon=CODIGO` de un link de promoción: se guarda y el checkout lo aplica solo. */
  readonly cupon = input<string | undefined>();

  protected readonly brand = inject(BrandService);
  private readonly publico = inject(PublicoService);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly evento = signal<EventoPublico | null>(null);
  protected readonly cargando = signal(true);
  /** uuid de la función elegida; por defecto la primera. */
  protected readonly funcionElegida = signal<string | null>(null);

  protected readonly funciones = computed(() => this.evento()?.funciones ?? []);
  protected readonly funcion = computed<FuncionPublica | null>(
    () =>
      this.funciones().find((f) => f.uuid === this.funcionElegida()) ?? this.funciones()[0] ?? null,
  );
  protected readonly uuidElegido = computed(() => this.funcion()?.uuid ?? null);
  private readonly rutaPrincipal = computed(() => {
    const im = this.evento()?.imagenes ?? {};
    return im['encabezado']?.[0] ?? im['home']?.[0] ?? im['slider']?.[0] ?? null;
  });
  protected readonly imagenPrincipal = computed(() => urlImagen(this.rutaPrincipal()));
  protected readonly srcsetPrincipal = computed(() => srcsetImagen(this.rutaPrincipal()));
  protected readonly imagenHome = computed(() => {
    const im = this.evento()?.imagenes ?? {};
    return urlImagenAncho(im['home']?.[0] ?? im['encabezado']?.[0] ?? null, 800);
  });
  /** Imágenes de la galería que no pudieron cargarse: se ocultan en vez de mostrar el ícono roto. */
  private readonly galeriaFallidas = signal<ReadonlySet<string>>(new Set());
  protected readonly galeria = computed(() =>
    (this.evento()?.imagenes['galeria'] ?? [])
      .map((ruta) => ({ chica: urlImagenAncho(ruta, 800), grande: urlImagen(ruta) }))
      .filter((imagen) => !this.galeriaFallidas().has(imagen.chica)),
  );
  protected readonly redes = computed<EnlaceRed[]>(() =>
    Object.entries(this.evento()?.redes ?? {})
      .filter((par): par is [string, string] => !!par[1] && par[1] !== 'null')
      .map(([clave, url]) => ({
        clave,
        url,
        icono: ICONOS_REDES[clave]?.icono ?? 'pi pi-link',
        titulo: ICONOS_REDES[clave]?.titulo ?? clave,
      })),
  );
  protected readonly video = computed<SafeResourceUrl | null>(() => {
    const url = urlEmbebible(this.evento()?.video_url);
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });
  protected readonly basesUrl = computed(() => limpiar(this.evento()?.bases_url));
  /** Alguna función vende bonos (pide datos por entrada). */
  protected readonly vendeBonos = computed(() => this.funciones().some((f) => f.carga_datos));
  protected readonly lugar = computed(() => this.funcion()?.lugar ?? null);
  /** "Lugar, localidad" para la portada. */
  protected readonly lugarLinea = computed(() => {
    const l = this.lugar();
    return l ? [l.nombre, l.localidad].filter(Boolean).join(', ') : '';
  });
  /** "Dirección, localidad" del lugar de la función elegida. */
  protected readonly lugarDireccion = computed(() => {
    const l = this.lugar();
    return l ? [l.direccion, l.localidad].filter(Boolean).join(', ') : '';
  });
  /** "Lugar, dirección" de una función. */
  protected lugarFuncion(f: FuncionPublica): string {
    return f.lugar ? [f.lugar.nombre, f.lugar.direccion].filter(Boolean).join(', ') : '';
  }
  protected readonly mapaUrl = computed(() => {
    const l = this.lugar();
    if (!l) return null;
    const consulta =
      l.lat && l.lng
        ? `${l.lat},${l.lng}`
        : [l.nombre, l.direccion, l.localidad].filter(Boolean).join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
  });

  /** Cupón que viene por link o quedó guardado en esta pestaña; se avisa en la ficha. */
  protected readonly cuponPendiente = signal<string | null>(null);
  /** Promociones abiertas de la función elegida, para el bloque de compra. */
  protected readonly promociones = computed(() => this.funcion()?.promociones ?? []);
  /** Cuotas de la función elegida, si alguna forma de pago web las ofrece. */
  protected readonly cuotas = computed(() => {
    const cuotas = this.funcion()?.cuotas;
    return cuotas?.texto ? cuotas : null;
  });

  protected describirCuotas = describirCuotas;

  constructor() {
    effect(() => {
      const enlace = this.enlace();
      // el cupón del link se lee sin seguirlo: un cambio de cupón no vuelve a pedir la ficha
      untracked(() => this.cargar(enlace));
    });
    effect(() => {
      guardarCuponPendiente(this.cupon());
      this.cuponPendiente.set(verCuponPendiente());
    });
  }

  protected elegir(funcion: FuncionPublica): void {
    this.funcionElegida.set(funcion.uuid);
  }

  /** Va a la selección de sección y ubicaciones de la función elegida (TIC-58). */
  protected comprar(funcion: FuncionPublica | null = this.funcion()): void {
    if (!funcion) return;
    void this.router.navigate(['/compra', funcion.uuid, 'ubicaciones']);
  }

  protected alFallar(evento: Event): void {
    alFallarImagen(evento);
  }

  protected ocultarDeGaleria(url: string): void {
    this.galeriaFallidas.update((s) => new Set([...s, url]));
  }

  /** `dd/MM/yyyy HH:mm` de la API a sus dos partes. */
  protected hora(funcion: FuncionPublica): string {
    return funcion.fechaString.split(' ')[1] ?? '';
  }

  /** Secciones de la función que todavía no abrieron o ya cerraron la venta web, con su texto. */
  protected seccionesConAviso(funcion: FuncionPublica): { nombre: string; texto: string }[] {
    return (funcion.secciones ?? [])
      .filter((s) => s.estado_venta !== 'disponible')
      .map((s) => ({
        nombre: s.nombre,
        texto:
          s.estado_venta === 'proximamente'
            ? s.venta_desde
              ? `Próximamente desde ${fechaCorta(s.venta_desde)}`
              : 'Próximamente'
            : 'Venta cerrada',
      }));
  }

  /** "Mínimo N / Máximo M por compra" de la función (los límites por sección se ven al elegir). */
  protected textoLimites(funcion: FuncionPublica): string {
    const partes: string[] = [];
    if (funcion.cantidad_min_compra && funcion.cantidad_min_compra > 1)
      partes.push(`Mínimo ${funcion.cantidad_min_compra}`);
    const maximos = [funcion.cantidad_max_compra, funcion.cantidad_max].filter(
      (v): v is number => !!v && v > 0,
    );
    if (maximos.length) partes.push(`Máximo ${Math.min(...maximos)}`);
    return partes.length ? `${partes.join(' / ')} por compra` : '';
  }

  private cargar(enlace: string): void {
    this.cargando.set(true);
    this.evento.set(null);
    this.publico
      .evento(enlace, this.cupon()?.trim().toUpperCase() || verCuponPendiente())
      .subscribe({
        next: (res) => {
          if (res.status !== 'success' || !res.records) {
            void this.router.navigate(['/error']);
            return;
          }
          const evento = res.records;
          this.evento.set(evento);
          this.funcionElegida.set(evento.funciones[0]?.uuid ?? null);
          this.seo.evento({
            nombre: evento.nombre,
            descripcion: evento.descripcion,
            imagenUrl: this.rutaPrincipal() ? this.imagenPrincipal() : null,
            url: `/evento/${encodeURIComponent(evento.enlace ?? enlace)}`,
          });
          this.cargando.set(false);
        },
        error: () => void this.router.navigate(['/error']),
      });
  }
}

/**
 * Cuotas de una forma de pago en una línea: "3 cuotas sin interés · 6 cuotas (recargo 10%)".
 * Un recargo fijo se informa en pesos.
 */
export function describirCuotas(cuotas: CuotaOfrecida[]): string {
  return cuotas
    .map((c) => {
      if (c.sin_interes) return `${c.cantidad} cuotas sin interés`;
      if (c.recargo_porcentaje !== null) {
        return `${c.cantidad} cuotas (recargo ${formatearPorcentaje(c.recargo_porcentaje)}%)`;
      }
      if (c.recargo_monto !== null) {
        return `${c.cantidad} cuotas (recargo $${formatearPesos(c.recargo_monto)})`;
      }
      return `${c.cantidad} cuotas (con interés)`;
    })
    .join(' · ');
}

function formatearPorcentaje(valor: number): string {
  return Number.isInteger(valor) ? String(valor) : valor.toFixed(2).replace('.', ',');
}

function formatearPesos(valor: number): string {
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(valor);
}

/** Algunos eventos viejos guardaron el texto 'null' en vez de vacío. */
function limpiar(valor: string | null | undefined): string | null {
  const v = valor?.trim();
  return v && v !== 'null' ? v : null;
}

/** URL de YouTube o Vimeo en su forma embebible; cualquier otra se usa tal cual. */
export function urlEmbebible(valor: string | null | undefined): string | null {
  const url = limpiar(valor);
  if (!url) return null;
  const youtube = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/,
  );
  if (youtube) return `https://www.youtube.com/embed/${youtube[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return /^https?:\/\//.test(url) ? url : null;
}
