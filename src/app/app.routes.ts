import { Routes } from '@angular/router';
import { authGuard } from './shared/guard/auth.guard';

/**
 * Misma estructura que la web vieja (ticketera-web/src/app/app.routes.ts) con componentes
 * placeholder. Todo cuelga de `PublicLayoutComponent` (navbar y footer). Identificadores en
 * URLs: `enlace` del evento o `uuid`, nunca `id`.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./shared/layout/public-layout/public-layout.component').then(
        (m) => m.PublicLayoutComponent,
      ),
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      {
        path: 'home',
        title: 'Inicio',
        loadComponent: () => import('./views/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'evento/:enlace',
        title: 'Evento',
        loadComponent: () =>
          import('./views/evento/evento.component').then((m) => m.EventoComponent),
      },
      {
        path: 'eventos-anteriores',
        title: 'Eventos anteriores',
        loadComponent: () =>
          import('./views/eventos-anteriores/eventos-anteriores.component').then(
            (m) => m.EventosAnterioresComponent,
          ),
      },
      {
        path: 'contacto',
        title: 'Contacto',
        loadComponent: () =>
          import('./views/contacto/contacto.component').then((m) => m.ContactoComponent),
      },
      {
        path: 'sesion',
        loadChildren: () => import('./views/sesion/sesion.routes').then((m) => m.SESION_ROUTES),
      },
      {
        path: 'mi-perfil',
        canMatch: [authGuard],
        loadChildren: () => import('./views/perfil/perfil.routes').then((m) => m.PERFIL_ROUTES),
      },
      {
        path: 'compra',
        canMatch: [authGuard],
        loadChildren: () => import('./views/compra/compra.routes').then((m) => m.COMPRA_ROUTES),
      },
      {
        // Link del correo de transferencia (TIC-76): pública; aceptar exige sesión y vuelve acá.
        path: 'transferencia/:token',
        title: 'Te transfirieron una entrada',
        loadComponent: () =>
          import('./views/transferencia/transferencia-token.component').then(
            (m) => m.TransferenciaTokenComponent,
          ),
      },
      {
        path: 'error',
        title: 'Error',
        loadComponent: () => import('./views/error/error.component').then((m) => m.ErrorComponent),
      },
      { path: '**', redirectTo: 'error' },
    ],
  },
];
