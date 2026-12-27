import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { AuthService } from '../../services/auth.service';
import { PublicLayoutComponent } from './public-layout.component';

describe('PublicLayoutComponent', () => {
  let fixture: ComponentFixture<PublicLayoutComponent>;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicLayoutComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
      ],
    }).compileComponents();
    auth = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();
  });

  it('sin sesión muestra "Ingresar" y los enlaces principales', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Ingresar');
    expect(el.querySelector('a[href="/contacto"]')).not.toBeNull();
    expect(el.querySelector('.navbar__usuario')).toBeNull();
  });

  it('con sesión muestra el nombre del usuario y oculta "Ingresar" del header', () => {
    auth.usuario.set({
      uuid: 'u1',
      email: 'ana@ejemplo.com',
      nombre: 'Ana',
      apellido: 'Pérez',
      documento: '30111222',
      celular: null,
      perfilCompleto: true,
      emailVerificado: true,
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.navbar__usuario')?.textContent).toContain('Ana');
    expect(el.querySelector('.navbar__usuario-nombre')).not.toBeNull();
    expect(el.querySelector('.navbar__ingresar')).toBeNull();
  });

  it('usa la parte local del email cuando no hay nombre', () => {
    auth.usuario.set({
      uuid: 'u1',
      email: 'ana@ejemplo.com',
      nombre: null,
      apellido: null,
      documento: null,
      celular: null,
      perfilCompleto: false,
      emailVerificado: true,
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.navbar__usuario-nombre')?.textContent?.trim()).toBe('ana');
  });

  it('abre el menú lateral y "Salir" cierra la sesión y vuelve a la home', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const logout = vi.spyOn(auth, 'logout').mockResolvedValue(undefined);
    auth.usuario.set({
      uuid: 'u1',
      email: 'ana@ejemplo.com',
      nombre: 'Ana',
      apellido: null,
      documento: null,
      celular: null,
      perfilCompleto: true,
      emailVerificado: true,
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>(
      '.navbar__hamburguesa, button[aria-label="Abrir menú"]',
    )?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const salir = document.querySelector<HTMLButtonElement>('.menu-lateral__salir');
    expect(salir).not.toBeNull();
    salir?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));
    expect(logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/home']);
  });
});
