import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { AuthService } from '../../../shared/services/auth.service';
import { VALIDADORES_CODIGO } from './clave.validators';

/**
 * Paso de verificación del email: el código ya fue enviado (en el registro, o lo reenvía el
 * usuario). Exige sesión iniciada (`auth/verificar-email` y `auth/enviar-codigo-email` son con
 * cookie, permitidos sin verificar). Emite `verificado` al validar.
 */
@Component({
  selector: 'app-verificar-email',
  imports: [ReactiveFormsModule, Button, InputText, Message],
  template: `
    <form [formGroup]="form" (ngSubmit)="verificar()" novalidate>
      <p-message severity="info" icon="pi pi-envelope" role="status">
        Te enviamos un código de 6 dígitos a <strong>{{ email() }}</strong>. Ingresalo para activar
        tu cuenta.
      </p-message>
      @if (error(); as mensaje) {
        <p-message severity="error" icon="pi pi-exclamation-circle" role="alert">
          {{ mensaje }}
        </p-message>
      }
      @if (aviso(); as mensaje) {
        <p-message severity="success" icon="pi pi-check" role="status">{{ mensaje }}</p-message>
      }
      <div class="field required">
        <label for="codigo">Código</label>
        <input
          pInputText
          id="codigo"
          class="sesion__codigo"
          formControlName="codigo"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="6"
          placeholder="000000"
          [invalid]="invalido()"
          fluid
          autofocus
        />
        @if (invalido()) {
          <small class="p-error">Ingresá los 6 dígitos del código.</small>
        }
      </div>
      <p-button type="submit" label="Verificar" [loading]="enviando()" [fluid]="true" />
      <p-button
        type="button"
        label="Reenviar el código"
        icon="pi pi-refresh"
        [text]="true"
        [loading]="reenviando()"
        [fluid]="true"
        (onClick)="reenviar()"
      />
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerificarEmailComponent {
  private readonly auth = inject(AuthService);

  readonly email = input.required<string>();
  readonly verificado = output<void>();

  protected readonly enviando = signal(false);
  protected readonly reenviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    codigo: ['', VALIDADORES_CODIGO],
  });

  protected invalido(): boolean {
    const c = this.form.controls.codigo;
    return c.invalid && (c.touched || c.dirty);
  }

  protected verificar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.aviso.set(null);
    this.auth.verificarEmail(this.form.getRawValue().codigo).subscribe({
      next: (res) => {
        this.enviando.set(false);
        if (res.status === 'success') {
          this.verificado.emit();
          return;
        }
        this.error.set(res.message || 'El código es inválido o venció. Pedí uno nuevo.');
        this.form.controls.codigo.reset();
      },
      error: (err: unknown) => {
        this.enviando.set(false);
        this.error.set(
          this.auth.mensajeError(err, 'No pudimos verificar el código. Intentá de nuevo.'),
        );
      },
    });
  }

  protected reenviar(): void {
    if (this.reenviando()) return;
    this.reenviando.set(true);
    this.error.set(null);
    this.aviso.set(null);
    this.auth.enviarCodigoEmail().subscribe({
      next: (res) => {
        this.reenviando.set(false);
        if (res.status === 'success') this.aviso.set(res.message || 'Te enviamos un código nuevo.');
        else this.error.set(res.message || 'No pudimos reenviar el código.');
      },
      error: (err: unknown) => {
        this.reenviando.set(false);
        this.error.set(this.auth.mensajeError(err, 'No pudimos reenviar el código.'));
      },
    });
  }
}
