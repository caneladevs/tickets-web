import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Password } from 'primeng/password';
import { AuthService } from '../../../shared/services/auth.service';
import { RecaptchaService } from '../../../shared/services/recaptcha.service';
import { VALIDADORES_CLAVE, VALIDADORES_CODIGO, clavesIguales } from '../shared/clave.validators';

type Paso = 'email' | 'codigo' | 'clave' | 'listo';

/**
 * Recuperación de contraseña en tres pasos sobre la misma pantalla: email (`auth/forgot-pass`),
 * código (`auth/validate-code`, devuelve un token corto) y nueva clave (`auth/change-pass`).
 */
@Component({
  selector: 'app-recuperar',
  imports: [ReactiveFormsModule, RouterLink, Button, InputText, Message, Password],
  templateUrl: './recuperar.component.html',
  styleUrl: '../shared/sesion-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecuperarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly recaptcha = inject(RecaptchaService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly paso = signal<Paso>('email');
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  private token = '';

  protected readonly formEmail = this.fb.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
  });
  protected readonly formCodigo = this.fb.group({ codigo: ['', VALIDADORES_CODIGO] });
  protected readonly formClave = this.fb.group(
    { pass: ['', VALIDADORES_CLAVE], confirmar: ['', [Validators.required]] },
    { validators: clavesIguales() },
  );

  protected get email(): string {
    return this.formEmail.getRawValue().email.trim().toLowerCase();
  }

  protected invalido(form: FormGroup, control: string): boolean {
    const c = form.get(control);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  protected clavesDistintas(): boolean {
    const confirmar = this.formClave.controls.confirmar;
    return this.formClave.hasError('distintas') && (confirmar.touched || confirmar.dirty);
  }

  protected async pedirCodigo(): Promise<void> {
    if (!this.arrancar(this.formEmail)) return;
    const token = await this.recaptcha.obtenerToken('recuperar');
    this.auth.recuperarClave(this.email, token).subscribe({
      next: (res) => {
        this.enviando.set(false);
        if (res.status !== 'success') {
          this.error.set(res.message);
          return;
        }
        this.aviso.set(res.message || 'Si el correo está registrado, vas a recibir un código.');
        this.paso.set('codigo');
      },
      error: (err: unknown) => this.fallo(err, 'No pudimos enviar el código. Intentá de nuevo.'),
    });
  }

  protected async validar(): Promise<void> {
    if (!this.arrancar(this.formCodigo)) return;
    const token = await this.recaptcha.obtenerToken('recuperar');
    this.auth.validarCodigo(this.email, this.formCodigo.getRawValue().codigo, token).subscribe({
      next: (res) => {
        this.enviando.set(false);
        if (res.status !== 'success' || !res.records?.token) {
          this.error.set(res.message || 'El código es inválido o venció.');
          this.formCodigo.controls.codigo.reset();
          return;
        }
        this.token = res.records.token;
        this.aviso.set(null);
        this.paso.set('clave');
      },
      error: (err: unknown) => this.fallo(err, 'No pudimos validar el código. Intentá de nuevo.'),
    });
  }

  protected cambiar(): void {
    if (!this.arrancar(this.formClave)) return;
    this.auth.cambiarClave(this.token, this.formClave.getRawValue().pass).subscribe({
      next: (res) => {
        this.enviando.set(false);
        if (res.status !== 'success') {
          this.error.set(res.message || 'El enlace venció. Volvé a repetir el proceso.');
          return;
        }
        this.paso.set('listo');
      },
      error: (err: unknown) =>
        this.fallo(err, 'No pudimos cambiar la contraseña. Intentá de nuevo.'),
    });
  }

  protected irAlLogin(): void {
    void this.router.navigate(['/sesion/login']);
  }

  /** Valida el form del paso, limpia mensajes y marca `enviando`. `false` si no hay que seguir. */
  private arrancar(form: { invalid: boolean; markAllAsTouched(): void }): boolean {
    if (this.enviando()) return false;
    if (form.invalid) {
      form.markAllAsTouched();
      return false;
    }
    this.enviando.set(true);
    this.error.set(null);
    return true;
  }

  private fallo(err: unknown, porDefecto: string): void {
    this.enviando.set(false);
    this.error.set(this.auth.mensajeError(err, porDefecto));
  }
}
