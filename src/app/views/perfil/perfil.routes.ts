import { Routes } from '@angular/router';

/** `/mi-perfil`: datos, domicilio y clave; `/mi-perfil/compras` y el detalle de cada compra. */
export const PERFIL_ROUTES: Routes = [
  {
    path: '',
    title: 'Mi perfil',
    loadComponent: () => import('./perfil.component').then((m) => m.PerfilComponent),
  },
  {
    path: 'compras',
    title: 'Mis compras',
    loadComponent: () => import('./compras/compras.component').then((m) => m.ComprasComponent),
  },
  {
    path: 'compras/:uuid',
    title: 'Detalle de la compra',
    loadComponent: () =>
      import('./compras/compra-detalle.component').then((m) => m.CompraDetalleComponent),
  },
];
