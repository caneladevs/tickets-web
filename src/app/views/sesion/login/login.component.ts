import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Password } from 'primeng/password';
import { ApiResponse } from '../../../shared/models/api-response.model';
import { DatosLoginWeb } from '../../../shared/models/sesion.model';
import { AuthService } from '../../../shared/services/auth.service';
import { RecaptchaService } from '../../../shared/services/recaptcha.service';
import { GoogleIdentityService } from '../shared/google-identity.service';
import { VerificarEmailComponent } from '../shared/verificar-email.component';

/**
 * Ingreso del comprador: email y contraseña, o Google. Si la cuenta todavía no verificó el
 * email, muestra el paso del código antes de seguir. Después vuelve a `returnUrl` (la compra
 * que pidió sesión) o a la home.
 */
@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Button,
    InputText,
    Message,
    Password,
    VerificarEmailComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: '../shared/sesion-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly recaptcha = inject(RecaptchaService);
  private readonly google = inject(GoogleIdentityService);

  /** `?expirada=1`: lo setea `AuthService.sesionExpirada()`. `?registrado=1`: viene del registro. */
  readonly expirada = input<string | undefined>(undefined);
  readonly registrado = input<string | undefined>(undefined);

  private readonly contenedorGoogle = viewChild<ElementRef<HTMLElement>>('google');

  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly googleVisible = signal(false);
  /** Email de la cuenta que todavía tiene que verificar el código (paso 2). */
  protected readonly pendienteVerificar = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    pass: ['', [Validators.required, Validators.maxLength(100)]],
  });

  constructor() {
    afterNextRender(() => void this.montarGoogle());
  }

  protected invalido(control: 'email' | 'pass'): boolean {
    const c = this.form.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  protected async ingresar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    const { email, pass } = this.form.getRawValue();
    const token = await this.recaptcha.obtenerToken('login');
    this.auth.login(email, pass, token).subscribe({
      next: (res) => this.resultado(res),
      error: (err: unknown) =>
        this.fallo(
          this.auth.mensajeError(
            err,
            'No pudimos iniciar la sesión. Intentá de nuevo en unos minutos.',
          ),
        ),
    });
  }

  protected verificado(): void {
    this.pendienteVerificar.set(null);
    void this.auth.cargarPerfil();
    void this.router.navigateByUrl(this.auth.rutaDespuesDeLogin(), { replaceUrl: true });
  }

  private async montarGoogle(): Promise<void> {
    const contenedor = this.contenedorGoogle()?.nativeElement;
    if (!contenedor) return;
    const ok = await this.google.renderizar(contenedor, (idToken) => this.conGoogle(idToken));
    this.googleVisible.set(ok);
  }

  private async conGoogle(idToken: string): Promise<void> {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.error.set(null);
    const token = await this.recaptcha.obtenerToken('login');
    this.auth.loginGoogle(idToken, token).subscribe({
      next: (res) => this.resultado(res),
      error: (err: unknown) =>
        this.fallo(
          this.auth.mensajeError(err, 'No pudimos ingresar con Google. Intentá de nuevo.'),
        ),
    });
  }

  private resultado(res: ApiResponse<DatosLoginWeb>): void {
    if (res.status !== 'success') {
      this.fallo(res.message);
      return;
    }
    this.enviando.set(false);
    if (!res.records.emailVerificado) {
      this.pendienteVerificar.set(res.records.usuario.email);
      return;
    }
    // Cuenta nueva desde Google: sin documento, se pide completar el perfil antes de comprar.
    const destino = res.records.nuevo ? '/mi-perfil' : this.auth.rutaDespuesDeLogin();
    void this.router.navigateByUrl(destino, { replaceUrl: true });
  }

  private fallo(mensaje: string): void {
    this.error.set(mensaje || 'Correo electrónico o contraseña incorrectos.');
    this.form.controls.pass.reset();
    this.enviando.set(false);
  }
}
