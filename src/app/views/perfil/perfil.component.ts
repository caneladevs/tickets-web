import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Password } from 'primeng/password';
import { Select } from 'primeng/select';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs';
import { OpcionSelect } from '../../shared/models/api-response.model';
import { AuthService } from '../../shared/services/auth.service';
import { SeoService } from '../../shared/services/seo.service';
import {
  VALIDADORES_CLAVE,
  VALIDADORES_DOCUMENTO,
  clavesIguales,
} from '../sesion/shared/clave.validators';
import { LocalidadOpcion, PerfilCompleto } from './model/perfil.model';
import { PerfilService } from './service/perfil.service';

type Solapa = 'datos' | 'domicilio' | 'clave';

/**
 * Mi perfil: datos personales, domicilio y cambio de clave en tres solapas. Los datos y el
 * domicilio van juntos a `PATCH auth/profile` (cada solapa manda lo suyo más lo que ya había);
 * la clave a `auth/change-pass-user`. Una cuenta creada desde Google llega sin documento: se
 * avisa y se enfoca ese campo, porque sin documento no se puede comprar.
 */
@Component({
  selector: 'app-perfil',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    InputText,
    InputNumber,
    Select,
    Password,
    Button,
    Message,
  ],
  templateUrl: './perfil.component.html',
  styleUrl: './perfil.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerfilComponent {
  private readonly auth = inject(AuthService);
  private readonly perfilService = inject(PerfilService);
  private readonly messageService = inject(MessageService);
  private readonly seo = inject(SeoService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly campoDocumento = viewChild<ElementRef<HTMLInputElement>>('documento');

  protected readonly solapa = signal<Solapa>('datos');
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly perfil = signal<PerfilCompleto | null>(null);
  protected readonly provincias = signal<OpcionSelect<number>[]>([]);
  protected readonly localidades = signal<LocalidadOpcion[]>([]);
  protected readonly cargandoLocalidades = signal(false);
  /** Cuenta sin documento (Google): aviso y foco en el campo. */
  protected readonly perfilIncompleto = computed(() => {
    const u = this.auth.usuario();
    return !!u && !u.perfilCompleto;
  });
  protected readonly email = computed(() => this.auth.usuario()?.email ?? '');

  protected readonly formDatos = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(255)]],
    apellido: ['', [Validators.required, Validators.maxLength(255)]],
    documento: ['', VALIDADORES_DOCUMENTO],
    celular: ['', [Validators.maxLength(30)]],
  });

  protected readonly formDomicilio = this.fb.group({
    id_provincia: this.fb.control<number | null>(null, Validators.required),
    id_localidad: this.fb.control<number | null>(null, Validators.required),
    calle: ['', [Validators.required, Validators.maxLength(255)]],
    numero: this.fb.control<number | null>(null),
    piso: ['', [Validators.maxLength(10)]],
    dpto: ['', [Validators.maxLength(10)]],
  });

  protected readonly formClave = this.fb.group(
    {
      pass_actual: ['', [Validators.required]],
      pass: ['', VALIDADORES_CLAVE],
      confirmar: ['', [Validators.required]],
    },
    { validators: clavesIguales() },
  );

  constructor() {
    this.seo.pagina('Mi perfil', 'Tus datos, tu domicilio y tu contraseña.');
    const solapa = this.route.snapshot.queryParamMap.get('solapa') as Solapa | null;
    if (solapa === 'domicilio' || solapa === 'clave') this.solapa.set(solapa);
    this.cargar();
    afterNextRender(() => {
      if (this.perfilIncompleto()) this.campoDocumento()?.nativeElement.focus();
    });
  }

  protected invalidoDatos(control: keyof typeof this.formDatos.controls): boolean {
    const c = this.formDatos.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  protected invalidoDomicilio(control: keyof typeof this.formDomicilio.controls): boolean {
    const c = this.formDomicilio.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  protected invalidoClave(control: keyof typeof this.formClave.controls): boolean {
    const c = this.formClave.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  protected clavesDistintas(): boolean {
    const confirmar = this.formClave.controls.confirmar;
    return this.formClave.hasError('distintas') && (confirmar.touched || confirmar.dirty);
  }

  protected cambiarSolapa(valor: string | number | undefined): void {
    if (valor !== undefined) this.solapa.set(String(valor) as Solapa);
  }

  /** Al cambiar la provincia se vuelven a pedir las localidades y se limpia la elegida. */
  protected cambioProvincia(idProvincia: number | null): void {
    this.formDomicilio.controls.id_localidad.setValue(null);
    this.localidades.set([]);
    if (idProvincia) this.cargarLocalidades(idProvincia);
  }

  protected guardarDatos(): void {
    if (this.guardando()) return;
    if (this.formDatos.invalid) {
      this.formDatos.markAllAsTouched();
      return;
    }
    this.enviar();
  }

  protected guardarDomicilio(): void {
    if (this.guardando()) return;
    if (this.formDomicilio.invalid) {
      this.formDomicilio.markAllAsTouched();
      return;
    }
    if (this.formDatos.invalid) {
      // Sin documento no se puede guardar nada: el backend exige los datos completos.
      this.formDatos.markAllAsTouched();
      this.solapa.set('datos');
      this.error.set('Completá primero tus datos personales.');
      return;
    }
    this.enviar(true);
  }

  protected cambiarClave(): void {
    if (this.guardando()) return;
    if (this.formClave.invalid) {
      this.formClave.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    const v = this.formClave.getRawValue();
    this.auth.cambiarClaveUsuario(v.pass_actual, v.pass).subscribe({
      next: (res) => {
        this.guardando.set(false);
        if (res.status !== 'success') {
          this.error.set(res.message);
          return;
        }
        this.formClave.reset();
        this.messageService.add({
          severity: 'success',
          summary: 'Contraseña actualizada',
          detail: 'La próxima vez ingresá con la nueva.',
          life: 4000,
        });
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        this.error.set(this.auth.mensajeError(err, 'No pudimos cambiar la contraseña.'));
      },
    });
  }

  private cargar(): void {
    this.cargando.set(true);
    this.perfilService.provincias().subscribe((lista) => this.provincias.set(lista));
    this.perfilService.perfil().subscribe({
      next: (res) => {
        this.cargando.set(false);
        if (res.status !== 'success' || !res.records) {
          this.error.set(res.message);
          return;
        }
        this.aplicar(res.records);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.error.set(this.auth.mensajeError(err, 'No pudimos cargar tu perfil.'));
      },
    });
  }

  /** Vuelca el perfil en los dos formularios (sin tocar la clave). */
  private aplicar(perfil: PerfilCompleto): void {
    this.perfil.set(perfil);
    const fisica = perfil.persona?.personaFisica ?? null;
    this.formDatos.reset({
      nombre: fisica?.nombre ?? '',
      apellido: fisica?.apellido ?? '',
      documento: fisica?.documento ?? '',
      celular: perfil.celular ?? perfil.persona?.telefono ?? '',
    });
    const d = perfil.domicilio ?? null;
    const idProvincia = d?.localidad?.id_provincia ?? null;
    this.formDomicilio.reset({
      id_provincia: idProvincia,
      id_localidad: d?.id_localidad ?? null,
      calle: d?.calle ?? '',
      numero: d?.numero ?? null,
      piso: d?.piso ?? '',
      dpto: d?.dpto ?? '',
    });
    if (idProvincia) this.cargarLocalidades(idProvincia);
  }

  private cargarLocalidades(idProvincia: number): void {
    this.cargandoLocalidades.set(true);
    this.perfilService.localidades(idProvincia).subscribe({
      next: (lista) => {
        this.localidades.set(lista);
        this.cargandoLocalidades.set(false);
      },
      error: () => this.cargandoLocalidades.set(false),
    });
  }

  /** Manda datos y, si `conDomicilio` o ya había uno completo, también el domicilio. */
  private enviar(conDomicilio = false): void {
    this.guardando.set(true);
    this.error.set(null);
    const datos = this.formDatos.getRawValue();
    const dom = this.formDomicilio.getRawValue();
    const mandarDomicilio = conDomicilio || (this.formDomicilio.valid && !!dom.calle);
    this.perfilService
      .actualizarPerfil({
        nombre: datos.nombre.trim(),
        apellido: datos.apellido.trim(),
        documento: datos.documento.trim(),
        celular: datos.celular.trim() || null,
        domicilio:
          mandarDomicilio && dom.id_localidad
            ? {
                calle: dom.calle.trim(),
                numero: dom.numero ?? null,
                piso: dom.piso.trim() || null,
                dpto: dom.dpto.trim() || null,
                id_localidad: dom.id_localidad,
              }
            : undefined,
      })
      .subscribe({
        next: (res) => {
          this.guardando.set(false);
          if (res.status !== 'success') {
            this.error.set(res.message);
            return;
          }
          if (res.records) this.aplicar(res.records);
          void this.auth.cargarPerfil();
          this.messageService.add({
            severity: 'success',
            summary: 'Perfil guardado',
            detail: res.message,
            life: 3000,
          });
        },
        error: (err: unknown) => {
          this.guardando.set(false);
          this.error.set(this.auth.mensajeError(err, 'No pudimos guardar tus datos.'));
        },
      });
  }
}
