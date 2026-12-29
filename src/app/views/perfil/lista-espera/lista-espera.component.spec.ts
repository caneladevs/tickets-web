import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { LISTA_ESPERA_ESTADOS } from '../../../../common/globals';
import { AuthService } from '../../../shared/services/auth.service';
import { ListaEsperaComponent } from './lista-espera.component';

function anotacion(extra: Record<string, unknown>) {
  return {
    id: 1,
    uuid: 'le-1',
    id_estado: LISTA_ESPERA_ESTADOS.EN_ESPERA,
    cantidad: 2,
    posicion: 4,
    token: null,
    estadoString: 'En espera',
    eventoString: 'Noche de Jazz',
    funcionString: '12/03/2027 20:30',
    seccionString: 'Campo',
    createdAtString: '27/12/2026 10:00',
    fechaVenceAvisoString: '',
    funcion: { uuid: 'f-1', evento: { nombre: 'Noche de Jazz', enlace: 'jazz' } },
    seccion: { uuid: 's-1', nombre: 'Campo' },
    ...extra,
  };
}

describe('ListaEsperaComponent (mi perfil)', () => {
  let http: HttpTestingController;
  const confirmation = { confirm: vi.fn() };
  const messages = { add: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [ListaEsperaComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        providePrimeNG(),
        { provide: ConfirmationService, useValue: confirmation },
        { provide: MessageService, useValue: messages },
        {
          provide: AuthService,
          useValue: { mensajeError: (_e: unknown, porDefecto: string) => porDefecto },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista las anotaciones con el puesto en la cola o el plazo del aviso', () => {
    const fixture = TestBed.createComponent(ListaEsperaComponent);
    fixture.detectChanges();
    http.expectOne('/api/tic-lista-espera/web/mias').flush({
      records: [
        anotacion({ uuid: 'le-1' }),
        anotacion({
          uuid: 'le-2',
          id_estado: LISTA_ESPERA_ESTADOS.AVISADO,
          estadoString: 'Avisado',
          posicion: null,
          token: 't-2',
          fechaVenceAvisoString: '30/12/2026 00:43',
        }),
      ],
      message: 'ok',
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const items = el.querySelectorAll('li.anotacion');
    expect(items.length).toBe(2);
    expect(items[0].querySelector('[data-test="puesto"]')?.textContent).toContain('Puesto 4');
    expect(items[0].querySelector('[data-test="comprar"]')).toBeNull();
    expect(items[1].querySelector('[data-test="aviso"]')?.textContent).toContain(
      '30/12/2026 00:43',
    );
    expect(items[1].querySelector('a[data-test="comprar"]')?.getAttribute('href')).toBe(
      '/compra/lista-espera/t-2',
    );
  });

  it('"Quitarme" pide confirmación y al aceptar borra la anotación y la saca de la lista', () => {
    const fixture = TestBed.createComponent(ListaEsperaComponent);
    fixture.detectChanges();
    http
      .expectOne('/api/tic-lista-espera/web/mias')
      .flush({ records: [anotacion({ uuid: 'le-1' })], message: 'ok' });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[data-test="quitar"] button')!.click();
    expect(confirmation.confirm).toHaveBeenCalledTimes(1);
    const opciones = confirmation.confirm.mock.calls[0][0] as { accept: () => void };
    opciones.accept();
    const baja = http.expectOne('/api/tic-lista-espera/web/le-1');
    expect(baja.request.method).toBe('DELETE');
    baja.flush({ records: null, message: 'Te quitamos de la lista de espera' });
    fixture.detectChanges();
    expect(el.querySelectorAll('li.anotacion').length).toBe(0);
    expect(el.querySelector('.espera__vacio')?.textContent).toContain(
      'No estás en ninguna lista de espera',
    );
  });
});
