import { Routes } from '@angular/router';

/** Pantallas sin sesión: login (email y Google), registro, recuperar clave. Placeholders de F0. */
export const SESION_ROUTES: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    title: 'Iniciar sesión',
    loadComponent: () => import('./login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'registro',
    title: 'Registrate',
    loadComponent: () => import('./registro/registro.component').then((m) => m.RegistroComponent),
  },
  {
    path: 'recuperar',
    title: 'Recuperar contraseña',
    loadComponent: () =>
      import('./recuperar/recuperar.component').then((m) => m.RecuperarComponent),
  },
];
