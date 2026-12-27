import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Password } from 'primeng/password';
import { AuthService } from '../../../shared/services/auth.service';
import { RecaptchaService } from '../../../shared/services/recaptcha.service';
import {
  VALIDADORES_CLAVE,
  VALIDADORES_DOCUMENTO,
  clavesIguales,
} from '../shared/clave.validators';
import { GoogleIdentityService } from '../shared/google-identity.service';
import { VerificarEmailComponent } from '../shared/verificar-email.component';

/**
 * Alta de cuenta de comprador en dos pasos: datos (el backend crea la cuenta y manda el código)
 * y verificación del email. Entre los dos se inicia sesión con las mismas credenciales, porque
 * `auth/verificar-email` exige cookie. Si el email ya tenía cuenta, el backend responde el mismo
 * mensaje y el login falla: se avisa y se ofrece ingresar o recuperar la clave.
 */
@Component({
  selector: 'app-registro',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Button,
    InputText,
    Message,
    Password,
    VerificarEmailComponent,
  ],
  templateUrl: './registro.component.html',
  styleUrl: '../shared/sesion-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistroComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly recaptcha = inject(RecaptchaService);
  private readonly google = inject(GoogleIdentityService);

  private readonly contenedorGoogle = viewChild<ElementRef<HTMLElement>>('google');

  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly googleVisible = signal(false);
  /** Email de la cuenta creada que está en el paso del código. */
  protected readonly pendienteVerificar = signal<string | null>(null);
  /** La cuenta se creó pero no se pudo iniciar sesión sola (email ya registrado, etc.). */
  protected readonly creadaSinSesion = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      nombre: ['', [Validators.required, Validators.maxLength(255)]],
      apellido: ['', [Validators.required, Validators.maxLength(255)]],
      documento: ['', VALIDADORES_DOCUMENTO],
      celular: ['', [Validators.maxLength(30)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      pass: ['', VALIDADORES_CLAVE],
      confirmar: ['', [Validators.required]],
    },
    { validators: clavesIguales() },
  );

  constructor() {
    afterNextRender(() => void this.montarGoogle());
  }

  protected invalido(control: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  protected clavesDistintas(): boolean {
    const confirmar = this.form.controls.confirmar;
    return this.form.hasError('distintas') && (confirmar.touched || confirmar.dirty);
  }

  protected async registrar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    const recaptchaToken = await this.recaptcha.obtenerToken('registro');
    this.auth
      .registro({
        email: v.email,
        pass: v.pass,
        nombre: v.nombre.trim(),
        apellido: v.apellido.trim(),
        documento: v.documento.trim(),
        celular: v.celular.trim() || undefined,
        recaptchaToken,
      })
      .subscribe({
        next: (res) => {
          if (res.status !== 'success') {
            this.fallo(res.message);
            return;
          }
          this.iniciarSesion(v.email, v.pass);
        },
        error: (err: unknown) =>
          this.fallo(this.auth.mensajeError(err, 'No pudimos crear la cuenta. Intentá de nuevo.')),
      });
  }

  protected verificado(): void {
    this.pendienteVerificar.set(null);
    void this.auth.cargarPerfil();
    void this.router.navigateByUrl(this.auth.rutaDespuesDeLogin(), { replaceUrl: true });
  }

  private async iniciarSesion(email: string, pass: string): Promise<void> {
    const token = await this.recaptcha.obtenerToken('login');
    this.auth.login(email, pass, token).subscribe({
      next: (res) => {
        this.enviando.set(false);
        if (res.status !== 'success') {
          this.creadaSinSesion.set(res.message);
          return;
        }
        if (res.records.emailVerificado) {
          void this.router.navigateByUrl(this.auth.rutaDespuesDeLogin(), { replaceUrl: true });
          return;
        }
        this.pendienteVerificar.set(res.records.usuario.email);
      },
      error: (err: unknown) => {
        this.enviando.set(false);
        this.creadaSinSesion.set(this.auth.mensajeError(err, 'No pudimos iniciar la sesión.'));
      },
    });
  }

  private async montarGoogle(): Promise<void> {
    const contenedor = this.contenedorGoogle()?.nativeElement;
    if (!contenedor) return;
    const ok = await this.google.renderizar(
      contenedor,
      (idToken) => this.conGoogle(idToken),
      'signup_with',
    );
    this.googleVisible.set(ok);
  }

  private async conGoogle(idToken: string): Promise<void> {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.error.set(null);
    const token = await this.recaptcha.obtenerToken('registro');
    this.auth.loginGoogle(idToken, token).subscribe({
      next: (res) => {
        this.enviando.set(false);
        if (res.status !== 'success') {
          this.error.set(res.message);
          return;
        }
        const destino = res.records.nuevo ? '/mi-perfil' : this.auth.rutaDespuesDeLogin();
        void this.router.navigateByUrl(destino, { replaceUrl: true });
      },
      error: (err: unknown) =>
        this.fallo(
          this.auth.mensajeError(err, 'No pudimos ingresar con Google. Intentá de nuevo.'),
        ),
    });
  }

  private fallo(mensaje: string): void {
    this.error.set(mensaje || 'No pudimos crear la cuenta. Revisá los datos e intentá de nuevo.');
    this.enviando.set(false);
  }
}
