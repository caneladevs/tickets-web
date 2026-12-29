import { environment } from '../../../environments/environment';

/** Imagen que se muestra cuando el evento no tiene foto o la URL falla. */
export const IMAGEN_EVENTO_POR_DEFECTO = 'assets/images/evento-sin-imagen.png';

/**
 * URL absoluta de un adjunto público a partir de la ruta relativa que devuelve la API
 * (`uploads/tic_evento/<archivo>`). Los uploads se sirven bajo el prefijo de la API
 * (`/api/uploads/...`), así en producción pasan por el mismo origen que el resto.
 */
export function urlImagen(ruta: string | null | undefined): string {
  if (!ruta) return IMAGEN_EVENTO_POR_DEFECTO;
  if (/^(https?:)?\/\//.test(ruta) || ruta.startsWith('data:')) return ruta;
  return `${environment.url}/${ruta.replace(/^\/+/, '')}`;
}

/** Sufijo de la versión WebP más grande (`IMAGEN_ANCHOS` del backend: 1920, 800 y 400). */
const SUFIJO_GRANDE = '-1920.webp';

/**
 * Como `urlImagen`, pero con la versión de `ancho` píxeles. La API devuelve la versión de 1920; si
 * la imagen no tiene versiones (llega el original) se usa tal cual.
 */
export function urlImagenAncho(ruta: string | null | undefined, ancho: 800 | 400): string {
  const url = urlImagen(ruta);
  return url.endsWith(SUFIJO_GRANDE) ? `${url.slice(0, -SUFIJO_GRANDE.length)}-${ancho}.webp` : url;
}

/** `srcset` para imágenes a lo ancho de la pantalla (el celular baja la de 800); null sin versiones. */
export function srcsetImagen(ruta: string | null | undefined): string | null {
  const grande = urlImagen(ruta);
  if (!grande.endsWith(SUFIJO_GRANDE)) return null;
  // En srcset los espacios y las comas separan candidatos: los nombres migrados pueden traerlos.
  const limpia = (url: string) => encodeURI(url).replace(/,/g, '%2C');
  return `${limpia(urlImagenAncho(ruta, 800))} 800w, ${limpia(grande)} 1920w`;
}

/** `(error)` de un `<img>`: reemplaza por la imagen por defecto una sola vez. */
export function alFallarImagen(evento: Event): void {
  const img = evento.target as HTMLImageElement | null;
  if (!img || img.dataset['fallback'] === '1') return;
  img.dataset['fallback'] = '1';
  img.removeAttribute('srcset');
  img.src = IMAGEN_EVENTO_POR_DEFECTO;
}
