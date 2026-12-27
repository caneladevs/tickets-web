import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { of } from 'rxjs';
import { AuthService, UsuarioWeb } from '../../shared/services/auth.service';
import { PerfilComponent } from './perfil.component';

const PERFIL = {
  id: 10,
  uuid: 'u-1',
  email: 'ana@tickets.local',
  celular: '+542995551234',
  persona: {
    telefono: null,
    personaFisica: { nombre: 'Ana', apellido: 'Pérez', documento: '30123456' },
  },
  domicilio: {
    calle: 'Av. Argentina',
    numero: 1250,
    piso: '2',
    dpto: 'B',
    id_localidad: 721,
    localidad: { id: 721, nombre: 'Neuquén', id_provincia: 58 },
  },
};

function usuario(perfilCompleto = true): UsuarioWeb {
  return {
    uuid: 'u-1',
    email: 'ana@tickets.local',
    nombre: 'Ana',
    apellido: 'Pérez',
    documento: perfilCompleto ? '30123456' : null,
    celular: null,
    perfilCompleto,
    emailVerificado: true,
  };
}

describe('PerfilComponent', () => {
  // jsdom no trae ResizeObserver y p-tablist lo usa para los botones de scroll.
  beforeAll(() => {
    if (!('ResizeObserver' in globalThis)) {
      (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  const auth = {
    usuario: signal<UsuarioWeb | null>(usuario()),
    cargarPerfil: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    cambiarClaveUsuario: vi.fn(),
    mensajeError: (_e: unknown, porDefecto: string) => porDefecto,
  };
  const messageService = { add: vi.fn() };
  let http: HttpTestingController;

  beforeEach(async () => {
    auth.usuario.set(usuario());
    auth.cargarPerfil.mockClear();
    auth.cambiarClaveUsuario.mockReset();
    messageService.add.mockReset();
    await TestBed.configureTestingModule({
      imports: [PerfilComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
        { provide: AuthService, useValue: auth },
        { provide: MessageService, useValue: messageService },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Crea el componente y responde el perfil, las provincias y las localidades. */
  function crear(perfil: Record<string, unknown> = PERFIL) {
    const fixture = TestBed.createComponent(PerfilComponent);
    fixture.detectChanges();
    http.expectOne('/api/geo-provincia/select').flush({
      records: [{ label: 'Neuquén', value: 58 }],
      message: 'ok',
    });
    http.expectOne('/api/auth/profile').flush({ records: perfil, message: 'ok' });
    if ((perfil as typeof PERFIL).domicilio?.localidad?.id_provincia) {
      http
        .expectOne((r) => r.url === '/api/geo-localidad/select')
        .flush({ records: [{ label: 'Neuquén', value: 721 }], message: 'ok' });
    }
    fixture.detectChanges();
    return fixture;
  }

  it('vuelca el perfil y el domicilio en los formularios', () => {
    const fixture = crear();
    const c = fixture.componentInstance as unknown as {
      formDatos: { getRawValue: () => Record<string, unknown> };
      formDomicilio: { getRawValue: () => Record<string, unknown> };
    };
    expect(c.formDatos.getRawValue()).toEqual({
      nombre: 'Ana',
      apellido: 'Pérez',
      documento: '30123456',
      celular: '+542995551234',
    });
    expect(c.formDomicilio.getRawValue()).toMatchObject({
      id_provincia: 58,
      id_localidad: 721,
      calle: 'Av. Argentina',
      numero: 1250,
    });
  });

  it('guarda los datos con PATCH auth/profile, refresca la sesión y avisa', () => {
    const fixture = crear();
    const c = fixture.componentInstance as unknown as {
      formDatos: { patchValue: (v: Record<string, string>) => void };
      guardarDatos: () => void;
    };
    c.formDatos.patchValue({ nombre: ' Ana María ', celular: '' });
    c.guardarDatos();
    const req = http.expectOne('/api/auth/profile');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toMatchObject({
      nombre: 'Ana María',
      apellido: 'Pérez',
      documento: '30123456',
      celular: null,
      domicilio: { calle: 'Av. Argentina', numero: 1250, id_localidad: 721 },
    });
    req.flush({ records: PERFIL, message: 'Perfil actualizado correctamente' });
    // Al aplicar el perfil devuelto se vuelven a pedir las localidades de la provincia.
    http
      .expectOne((r) => r.url === '/api/geo-localidad/select')
      .flush({ records: [], message: 'ok' });
    expect(auth.cargarPerfil).toHaveBeenCalled();
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('no manda nada si el documento es inválido y marca el error', () => {
    const fixture = crear();
    const c = fixture.componentInstance as unknown as {
      formDatos: { patchValue: (v: Record<string, string>) => void };
      guardarDatos: () => void;
    };
    c.formDatos.patchValue({ documento: '12' });
    c.guardarDatos();
    http.expectNone('/api/auth/profile');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.p-error').length).toBeGreaterThan(0);
  });

  it('muestra el aviso de perfil incompleto (cuenta de Google sin documento)', () => {
    auth.usuario.set(usuario(false));
    const fixture = crear({
      ...PERFIL,
      persona: { personaFisica: { nombre: 'Ana', apellido: 'Pérez', documento: null } },
      domicilio: null,
    });
    const aviso = fixture.nativeElement.querySelector('.perfil__aviso, p-message');
    expect(aviso?.textContent).toContain('necesitamos tu documento');
  });

  it('cambia la clave por AuthService y limpia el formulario', () => {
    auth.cambiarClaveUsuario.mockReturnValue(
      of({ status: 'success', records: null, message: 'Contraseña actualizada con éxito' }),
    );
    const fixture = crear();
    const c = fixture.componentInstance as unknown as {
      formClave: {
        setValue: (v: Record<string, string>) => void;
        getRawValue: () => Record<string, string>;
      };
      cambiarClave: () => void;
    };
    c.formClave.setValue({
      pass_actual: 'Vieja12345',
      pass: 'Nueva12345',
      confirmar: 'Nueva12345',
    });
    c.cambiarClave();
    expect(auth.cambiarClaveUsuario).toHaveBeenCalledWith('Vieja12345', 'Nueva12345');
    expect(c.formClave.getRawValue()['pass']).toBe('');
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });
});
