import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { RecaptchaService } from '../../shared/services/recaptcha.service';
import { ContactoComponent } from './contacto.component';

describe('ContactoComponent', () => {
  const recaptcha = { obtenerToken: vi.fn<() => Promise<string | undefined>>() };
  const messageService = { add: vi.fn() };
  let http: HttpTestingController;

  beforeEach(async () => {
    recaptcha.obtenerToken.mockReset();
    messageService.add.mockReset();
    await TestBed.configureTestingModule({
      imports: [ContactoComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
        { provide: RecaptchaService, useValue: recaptcha },
        { provide: MessageService, useValue: messageService },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function crear() {
    const fixture = TestBed.createComponent(ContactoComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('no envía nada con el formulario incompleto y marca los errores', async () => {
    const fixture = crear();
    const componente = fixture.componentInstance as unknown as {
      enviar: () => Promise<void>;
      form: { controls: { nombre: { touched: boolean } } };
    };
    await componente.enviar();
    http.expectNone('/api/tic-mail/contacto');
    expect(componente.form.controls.nombre.touched).toBe(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.p-error').length).toBeGreaterThan(0);
  });

  it('manda el token de reCAPTCHA y los campos recortados, y muestra el éxito', async () => {
    recaptcha.obtenerToken.mockResolvedValue('tok-123');
    const fixture = crear();
    const componente = fixture.componentInstance as unknown as {
      enviar: () => Promise<void>;
      enviado: () => boolean;
      form: { setValue: (v: Record<string, string>) => void };
    };
    componente.form.setValue({
      nombre: '  Ana ',
      email: 'ana@tickets.local',
      telefono: '',
      asunto: 'Entradas',
      mensaje: 'Hola ',
    });
    const envio = componente.enviar();
    await fixture.whenStable();
    const req = http.expectOne('/api/tic-mail/contacto');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      nombre: 'Ana',
      email: 'ana@tickets.local',
      mensaje: 'Hola',
      asunto: 'Entradas',
      recaptchaToken: 'tok-123',
    });
    expect(recaptcha.obtenerToken).toHaveBeenCalledWith('contacto');
    req.flush({ records: null, message: 'Mensaje enviado. Gracias por escribirnos.' });
    await envio;
    expect(componente.enviado()).toBe(true);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Tu mensaje fue enviado');
  });

  it('sin reCAPTCHA configurado no manda token, y un error del backend se muestra en pantalla', async () => {
    recaptcha.obtenerToken.mockResolvedValue(undefined);
    const fixture = crear();
    const componente = fixture.componentInstance as unknown as {
      enviar: () => Promise<void>;
      enviado: () => boolean;
      error: () => string | null;
      form: { setValue: (v: Record<string, string>) => void };
    };
    componente.form.setValue({
      nombre: 'Ana',
      email: 'ana@tickets.local',
      telefono: '',
      asunto: '',
      mensaje: 'Hola',
    });
    const envio = componente.enviar();
    await fixture.whenStable();
    const req = http.expectOne('/api/tic-mail/contacto');
    expect(req.request.body).toEqual({
      nombre: 'Ana',
      email: 'ana@tickets.local',
      mensaje: 'Hola',
    });
    req.flush(
      { records: 400, message: 'La verificación de reCAPTCHA falló.' },
      { status: 400, statusText: 'Bad Request' },
    );
    await envio;
    expect(componente.enviado()).toBe(false);
    expect(componente.error()).toBe('La verificación de reCAPTCHA falló.');
  });
});
