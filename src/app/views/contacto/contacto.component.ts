import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { TextareaModule } from 'primeng/textarea';
import { firstValueFrom } from 'rxjs';
import { BrandService } from '../../shared/services/brand.service';
import { RecaptchaService } from '../../shared/services/recaptcha.service';
import { SeoService } from '../../shared/services/seo.service';
import { ServerService } from '../../shared/services/server.service';

/** Lo que recibe `POST tic-mail/contacto` (ContactoDto del backend). */
export interface ContactoPayload {
  nombre: string;
  email: string;
  telefono?: string;
  asunto?: string;
  mensaje: string;
  recaptchaToken?: string;
}

/**
 * Formulario de contacto de la web. Sin sesión; reCAPTCHA v3 (acción `contacto`) frena el spam y
 * el backend lo verifica con `RecaptchaGuard`. Mobile first: una columna, botón ancho.
 */
@Component({
  selector: 'app-contacto',
  imports: [ReactiveFormsModule, InputTextModule, TextareaModule, ButtonModule, Message],
  templateUrl: './contacto.component.html',
  styleUrl: './contacto.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactoComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly server = inject(ServerService);
  private readonly recaptcha = inject(RecaptchaService);
  private readonly messageService = inject(MessageService);
  private readonly seo = inject(SeoService);
  protected readonly brand = inject(BrandService);

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    telefono: ['', [Validators.maxLength(50)]],
    asunto: ['', [Validators.maxLength(200)]],
    mensaje: ['', [Validators.required, Validators.maxLength(5000)]],
  });

  protected readonly enviando = signal(false);
  protected readonly enviado = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.seo.pagina('Contacto', 'Escribinos por consultas sobre eventos, entradas o tu compra.');
  }

  protected invalido(campo: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  protected async enviar(): Promise<void> {
    if (this.enviando()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.enviando.set(true);
    this.error.set(null);
    try {
      const v = this.form.getRawValue();
      const payload: ContactoPayload = {
        nombre: v.nombre.trim(),
        email: v.email.trim(),
        mensaje: v.mensaje.trim(),
        ...(v.telefono.trim() ? { telefono: v.telefono.trim() } : {}),
        ...(v.asunto.trim() ? { asunto: v.asunto.trim() } : {}),
      };
      const recaptchaToken = await this.recaptcha.obtenerToken('contacto');
      if (recaptchaToken) payload.recaptchaToken = recaptchaToken;
      const res = await firstValueFrom(this.server.post('tic-mail/contacto', payload));
      if (res.status === 'success') {
        this.enviado.set(true);
        this.form.reset();
        this.messageService.add({
          severity: 'success',
          summary: 'Mensaje enviado',
          detail: res.message || 'Gracias por escribirnos. Te respondemos a la brevedad.',
          life: 5000,
        });
      } else {
        this.error.set(res.message || 'No pudimos enviar tu mensaje. Probá de nuevo.');
      }
    } catch {
      this.error.set('No pudimos enviar tu mensaje. Revisá tu conexión y probá de nuevo.');
    } finally {
      this.enviando.set(false);
    }
  }

  protected otroMensaje(): void {
    this.enviado.set(false);
    this.error.set(null);
  }
}
