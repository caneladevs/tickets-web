import { Routes } from '@angular/router';

const ESTADO = () => import('./estado/estado.component').then((m) => m.EstadoCompraComponent);

/**
 * Flujo de compra (F7): `:uuidFuncion/ubicaciones` -> `:uuid/checkout` -> estado de la compra.
 * Las pasarelas devuelven al comprador a `:uuid/exito`, `:uuid/pendiente` o `:uuid/error`
 * (`WEB_URL` del backend); `finalizada`, `cancelada` y `retorno` son los destinos internos. Todas
 * muestran el estado real de la venta: `data.resultado` solo dice con qué volvió.
 */
export const COMPRA_ROUTES: Routes = [
  {
    path: ':uuidFuncion/ubicaciones',
    title: 'Elegí tus entradas',
    loadComponent: () =>
      import('./ubicaciones/ubicaciones.component').then((m) => m.UbicacionesComponent),
  },
  {
    path: ':uuid/checkout',
    title: 'Checkout',
    loadComponent: () => import('./checkout/checkout.component').then((m) => m.CheckoutComponent),
  },
  {
    path: ':uuid/finalizada',
    title: 'Compra finalizada',
    loadComponent: ESTADO,
    data: { resultado: 'finalizada' },
  },
  {
    path: ':uuid/pendiente',
    title: 'Compra pendiente',
    loadComponent: ESTADO,
    data: { resultado: 'pendiente' },
  },
  {
    path: ':uuid/cancelada',
    title: 'Compra cancelada',
    loadComponent: ESTADO,
    data: { resultado: 'cancelada' },
  },
  { path: ':uuid/exito', title: 'Tu compra', loadComponent: ESTADO, data: { resultado: 'exito' } },
  { path: ':uuid/error', title: 'Tu compra', loadComponent: ESTADO, data: { resultado: 'error' } },
  {
    path: ':uuid/retorno',
    title: 'Tu compra',
    loadComponent: ESTADO,
    data: { resultado: 'retorno' },
  },
];
