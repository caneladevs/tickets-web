import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { BrandService } from './brand.service';

/** Datos de una ficha de evento para compartir (Open Graph y Twitter card). */
export interface SeoEvento {
  nombre: string;
  descripcion?: string | null;
  /** URL absoluta o relativa de la imagen de encabezado; relativa se resuelve contra el origen. */
  imagenUrl?: string | null;
  /** URL canónica de la ficha (`/evento/<enlace>`); relativa se resuelve contra el origen. */
  url: string;
}

const DESCRIPCION_BASE = 'Comprá tus entradas online.';

/**
 * Título y metadatos por página: `Title`, `meta description`, Open Graph y Twitter card.
 *
 * Los que no ejecutan JavaScript (WhatsApp, Facebook, X) no ven estos cambios: para ellos Caddy
 * escribe las etiquetas del evento en el HTML (`docker/evento.html`). Este servicio las mantiene al
 * día mientras se navega dentro de la aplicación.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly brand = inject(BrandService);

  /** Página común: `<título> | <marca>` y descripción (la base si no se indica). */
  pagina(titulo: string, descripcion?: string | null): void {
    const marca = this.brand.nombre();
    const tituloCompleto = titulo ? `${titulo} | ${marca}` : marca;
    this.aplicar({
      titulo: tituloCompleto,
      descripcion: descripcion || DESCRIPCION_BASE,
      url: this.absoluta(this.document.location?.pathname ?? '/'),
      tipo: 'website',
      imagen: null,
    });
  }

  /** Ficha de evento: título del evento, su descripción, imagen de encabezado y URL canónica. */
  evento(datos: SeoEvento): void {
    const marca = this.brand.nombre();
    this.aplicar({
      titulo: `${datos.nombre} | ${marca}`,
      descripcion: recortar(
        limpiarHtml(datos.descripcion) || `${datos.nombre}. ${DESCRIPCION_BASE}`,
      ),
      url: this.absoluta(datos.url),
      tipo: 'event',
      imagen: datos.imagenUrl ? this.absoluta(datos.imagenUrl) : null,
    });
  }

  /** Vuelve a los valores base (marca y descripción general). */
  limpiar(): void {
    this.aplicar({
      titulo: this.brand.nombre(),
      descripcion: DESCRIPCION_BASE,
      url: this.absoluta('/'),
      tipo: 'website',
      imagen: null,
    });
  }

  private aplicar(m: {
    titulo: string;
    descripcion: string;
    url: string;
    tipo: 'website' | 'event';
    imagen: string | null;
  }): void {
    this.title.setTitle(m.titulo);
    this.meta.updateTag({ name: 'description', content: m.descripcion });
    this.meta.updateTag({ property: 'og:site_name', content: this.brand.nombre() });
    this.meta.updateTag({ property: 'og:title', content: m.titulo });
    this.meta.updateTag({ property: 'og:description', content: m.descripcion });
    this.meta.updateTag({ property: 'og:url', content: m.url });
    this.meta.updateTag({ property: 'og:type', content: m.tipo });
    this.meta.updateTag({ name: 'twitter:title', content: m.titulo });
    this.meta.updateTag({ name: 'twitter:description', content: m.descripcion });
    // Medidas de la imagen que escribió el servidor: ya no valen si cambia la imagen.
    for (const dato of ['type', 'width', 'height']) {
      this.meta.removeTag(`property='og:image:${dato}'`);
    }
    if (m.imagen) {
      this.meta.updateTag({ property: 'og:image', content: m.imagen });
      this.meta.updateTag({ name: 'twitter:image', content: m.imagen });
      this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    } else {
      this.meta.removeTag("property='og:image'");
      this.meta.removeTag("name='twitter:image'");
      this.meta.updateTag({ name: 'twitter:card', content: 'summary' });
    }
    this.canonica(m.url);
  }

  private canonica(url: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>("link[rel='canonical']");
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private absoluta(url: string): string {
    if (/^https?:\/\//i.test(url)) return url;
    const origen = this.document.location?.origin ?? '';
    return `${origen}/${url.replace(/^\/+/, '')}`;
  }
}

function limpiarHtml(valor?: string | null): string {
  return (valor ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function recortar(texto: string, maximo = 160): string {
  if (texto.length <= maximo) return texto;
  return `${texto.slice(0, maximo - 1).trimEnd()}…`;
}
