import { Routes } from '@angular/router';

const ESTADO = () => import('./estado/estado.component').then((m) => m.EstadoCompraComponent);

/**
 * Flujo de compra (F7): `:uuidFuncion/ubicaciones` -> `:uuid/checkout` -> estado de la compra.
 * `lista-espera/:token` es el link del correo de la lista de espera (TIC-74): valida el aviso y
 * crea la venta con el cupo apartado.
 * Las pasarelas devuelven al comprador a `:uuid/exito`, `:uuid/pendiente` o `:uuid/error`
 * (`WEB_URL` del backend); `finalizada`, `cancelada` y `retorno` son los destinos internos. Todas
 * muestran el estado real de la venta: `data.resultado` solo dice con qué volvió.
 */
export const COMPRA_ROUTES: Routes = [
  {
    path: 'lista-espera/:token',
    title: 'Se liberaron lugares',
    loadComponent: () =>
      import('./lista-espera/lista-espera-token.component').then(
        (m) => m.ListaEsperaTokenComponent,
      ),
  },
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
    title: 'Compra confirmada',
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
