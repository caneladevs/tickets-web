import { VENTA_ESTADOS } from '../../../../common/globals';

export type SeveridadEstado = 'success' | 'warn' | 'danger' | 'secondary' | 'info';

/** Color de la etiqueta de estado de una compra en "mis compras" y en el detalle. */
export function severidadEstado(idEstado: number): SeveridadEstado {
  switch (idEstado) {
    case VENTA_ESTADOS.FINALIZADA:
      return 'success';
    case VENTA_ESTADOS.PENDIENTE_PAGO:
    case VENTA_ESTADOS.PENDIENTE_PAGO_GATEWAY:
    case VENTA_ESTADOS.PROCESO_PAGO:
      return 'warn';
    case VENTA_ESTADOS.PAGO_RECHAZADO:
    case VENTA_ESTADOS.CANCELADA_SISTEMA:
    case VENTA_ESTADOS.CANCELADA_USUARIO:
      return 'danger';
    case VENTA_ESTADOS.CREADA:
      return 'info';
    default:
      return 'secondary';
  }
}

/** Texto del estado para el comprador: "Finalizada" se lee como que el evento ya pasó. */
export function etiquetaEstado(idEstado: number, estado: string): string {
  return esFinalizada(idEstado) ? 'Confirmada' : estado;
}

export function esFinalizada(idEstado: number): boolean {
  return idEstado === VENTA_ESTADOS.FINALIZADA;
}
