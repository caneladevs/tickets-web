import { Routes } from '@angular/router';

/**
 * Flujo de compra (F7): ubicaciones -> checkout -> pendiente | finalizada | cancelada.
 * Misma estructura que la web vieja, con `uuid` en vez de `id`. Placeholders de F0.
 */
export const COMPRA_ROUTES: Routes = [
  {
    path: 'cancelada',
    title: 'Compra cancelada',
    loadComponent: () => import('./estado/estado.component').then((m) => m.EstadoCompraComponent),
    data: { estado: 'cancelada' },
  },
  {
    path: 'finalizada',
    title: 'Compra finalizada',
    loadComponent: () => import('./estado/estado.component').then((m) => m.EstadoCompraComponent),
    data: { estado: 'finalizada' },
  },
  {
    path: 'pendiente',
    title: 'Compra pendiente',
    loadComponent: () => import('./estado/estado.component').then((m) => m.EstadoCompraComponent),
    data: { estado: 'pendiente' },
  },
  {
    path: ':uuidEvento/ubicacion/:uuidFuncion/:uuidSeccion',
    title: 'Elegí tus ubicaciones',
    loadComponent: () =>
      import('./ubicaciones/ubicaciones.component').then((m) => m.UbicacionesComponent),
  },
  {
    path: ':uuidVenta/checkout',
    title: 'Checkout',
    loadComponent: () => import('./checkout/checkout.component').then((m) => m.CheckoutComponent),
  },
];
