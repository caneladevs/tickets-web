/**
 * Cupón que llegó por link (`/evento/:enlace?cupon=CODIGO`). La ficha lo guarda y el checkout lo
 * aplica al entrar, así el comprador no tiene que copiarlo. Vive en `sessionStorage`: dura la pestaña.
 */
const CLAVE = 'tickets.cupon';

export function guardarCuponPendiente(codigo: string | null | undefined): void {
  const c = codigo?.trim().toUpperCase();
  if (!c) return;
  try {
    sessionStorage.setItem(CLAVE, c.slice(0, 50));
  } catch {
    /* sin storage (modo privado estricto): el comprador lo escribe a mano */
  }
}

/** Devuelve el cupón pendiente y lo borra, para que se intente una sola vez. */
export function tomarCuponPendiente(): string | null {
  try {
    const c = sessionStorage.getItem(CLAVE);
    if (c) sessionStorage.removeItem(CLAVE);
    return c;
  } catch {
    return null;
  }
}

export function verCuponPendiente(): string | null {
  try {
    return sessionStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}
