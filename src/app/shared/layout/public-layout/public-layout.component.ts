import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { BrandService } from '../../services/brand.service';

/** Layout público: navbar fija arriba, contenido y footer. Mobile first. */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayoutComponent {
  protected readonly brand = inject(BrandService);
  protected readonly anio = new Date().getFullYear();
  protected readonly enlaces = [
    { label: 'Inicio', ruta: '/home' },
    { label: 'Contacto', ruta: '/contacto' },
  ];
}
