import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { AvatarModule } from 'primeng/avatar';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { MenuModule } from 'primeng/menu';
import { AuthService } from '../../services/auth.service';
import { BrandService } from '../../services/brand.service';

/**
 * Layout público: header fijo con marca, enlaces y sesión (botón "Ingresar" o menú de usuario),
 * menú lateral en móvil, contenido y footer. Mobile first.
 */
@Component({
  selector: 'app-public-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ButtonModule,
    MenuModule,
    DrawerModule,
    AvatarModule,
  ],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayoutComponent {
  protected readonly brand = inject(BrandService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly anio = new Date().getFullYear();
  protected readonly enlaces = [
    { label: 'Inicio', ruta: '/home', icono: 'pi pi-home' },
    { label: 'Eventos anteriores', ruta: '/eventos-anteriores', icono: 'pi pi-history' },
    { label: 'Contacto', ruta: '/contacto', icono: 'pi pi-envelope' },
  ];
  /** Menú lateral (móvil) abierto. */
  protected readonly menuAbierto = signal(false);

  /** Nombre corto para el header: nombre, o la parte local del email. */
  protected readonly nombreUsuario = computed(() => {
    const u = this.auth.usuario();
    if (!u) return '';
    return u.nombre?.trim() || u.email.split('@')[0];
  });
  protected readonly iniciales = computed(() => {
    const u = this.auth.usuario();
    if (!u) return '';
    const letras = `${u.nombre?.[0] ?? ''}${u.apellido?.[0] ?? ''}`.trim();
    return (letras || u.email[0]).toUpperCase();
  });

  /** Opciones del menú de usuario (escritorio, popup). */
  protected readonly menuUsuario: MenuItem[] = [
    { label: 'Mi perfil', icon: 'pi pi-user', routerLink: '/mi-perfil' },
    { label: 'Mis compras', icon: 'pi pi-ticket', routerLink: '/mi-perfil/compras' },
    { separator: true },
    { label: 'Salir', icon: 'pi pi-sign-out', command: () => void this.salir() },
  ];

  protected abrirMenu(): void {
    this.menuAbierto.set(true);
  }

  protected cerrarMenu(): void {
    this.menuAbierto.set(false);
  }

  protected async salir(): Promise<void> {
    this.cerrarMenu();
    await this.auth.logout();
    await this.router.navigate(['/home']);
  }
}
