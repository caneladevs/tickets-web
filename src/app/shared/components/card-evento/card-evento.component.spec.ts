import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { IMAGEN_EVENTO_POR_DEFECTO } from '../../helpers/imagenes';
import { EventoHome } from '../../models/publico.model';
import { CardEventoComponent } from './card-evento.component';

const EVENTO: EventoHome = {
  uuid: 'e1',
  nombre: 'Festival',
  nombre_corto: null,
  orden: 1,
  enlace: 'festival',
  carga_datos: false,
  cantidad_funciones: 3,
  proxima_funcion: {
    uuid: 'f1',
    fecha_desde: '2027-02-12T23:00:00.000Z',
    fechaString: '12/02/2027 20:00',
    lugar: 'Paseo',
  },
  imagenes: { home: 'uploads/tic_evento/h.png', slider: null, sliders: [] },
};

describe('CardEventoComponent', () => {
  let fixture: ComponentFixture<CardEventoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CardEventoComponent],
      providers: [provideRouter([]), providePrimeNG()],
    }).compileComponents();
    fixture = TestBed.createComponent(CardEventoComponent);
  });

  it('muestra imagen bajo /api, nombre, próxima función, lugar y cantidad de funciones', () => {
    fixture.componentRef.setInput('evento', EVENTO);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('img')?.getAttribute('src')).toBe('/api/uploads/tic_evento/h.png');
    expect(el.textContent).toContain('Festival');
    expect(el.textContent).toContain('12/02/2027 20:00');
    expect(el.textContent).toContain('Paseo');
    expect(el.textContent).toContain('3 funciones');
    expect(el.textContent).toContain('Comprá tus entradas');
  });

  it('anuncia las cuotas cuando el evento las ofrece y no muestra nada si no', () => {
    fixture.componentRef.setInput('evento', {
      ...EVENTO,
      cuotas_texto: 'Hasta 3 cuotas sin interés con Nave',
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-test="cuotas"]')?.textContent).toContain(
      'Hasta 3 cuotas sin interés con Nave',
    );
    fixture.componentRef.setInput('evento', { ...EVENTO, cuotas_texto: null });
    fixture.detectChanges();
    expect(el.querySelector('[data-test="cuotas"]')).toBeNull();
  });

  it('sin imagen usa la imagen por defecto y con carga_datos vende bonos', () => {
    fixture.componentRef.setInput('evento', {
      ...EVENTO,
      carga_datos: true,
      imagenes: { home: null, slider: null, sliders: [] },
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('img')?.getAttribute('src')).toBe(IMAGEN_EVENTO_POR_DEFECTO);
    expect(el.textContent).toContain('Comprá tus bonos');
  });
});
