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

/** `(error)` de un `<img>`: reemplaza por la imagen por defecto una sola vez. */
export function alFallarImagen(evento: Event): void {
  const img = evento.target as HTMLImageElement | null;
  if (!img || img.dataset['fallback'] === '1') return;
  img.dataset['fallback'] = '1';
  img.src = IMAGEN_EVENTO_POR_DEFECTO;
}
