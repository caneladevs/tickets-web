import { IMAGEN_EVENTO_POR_DEFECTO, srcsetImagen, urlImagenAncho } from './imagenes';

describe('imagenes', () => {
  const grande = 'uploads/tic_evento/a.jpg-1920.webp';

  it('urlImagenAncho elige la versión pedida y deja el original si no hay versiones', () => {
    expect(urlImagenAncho(grande, 800)).toBe('/api/uploads/tic_evento/a.jpg-800.webp');
    expect(urlImagenAncho('uploads/tic_evento/a.jpg', 800)).toBe('/api/uploads/tic_evento/a.jpg');
    expect(urlImagenAncho(null, 800)).toBe(IMAGEN_EVENTO_POR_DEFECTO);
  });

  it('srcsetImagen ofrece 800 y 1920, y codifica espacios y comas', () => {
    expect(srcsetImagen(grande)).toBe(
      '/api/uploads/tic_evento/a.jpg-800.webp 800w, /api/uploads/tic_evento/a.jpg-1920.webp 1920w',
    );
    expect(srcsetImagen('uploads/x/mi foto, 1.jpg-1920.webp')).toBe(
      '/api/uploads/x/mi%20foto%2C%201.jpg-800.webp 800w, /api/uploads/x/mi%20foto%2C%201.jpg-1920.webp 1920w',
    );
    expect(srcsetImagen('uploads/tic_evento/a.jpg')).toBeNull();
  });
});
