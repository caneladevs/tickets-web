import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { BrandService } from './brand.service';
import { SeoService } from './seo.service';

describe('SeoService', () => {
  let seo: SeoService;
  let meta: Meta;
  let title: Title;
  let document: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: BrandService, useValue: { nombre: () => 'Canela Tickets' } }],
    });
    seo = TestBed.inject(SeoService);
    meta = TestBed.inject(Meta);
    title = TestBed.inject(Title);
    document = TestBed.inject(DOCUMENT);
  });

  const contenido = (selector: string) => meta.getTag(selector)?.getAttribute('content');

  it('pagina() arma el título con la marca y la descripción base', () => {
    seo.pagina('Contacto');
    expect(title.getTitle()).toBe('Contacto | Canela Tickets');
    expect(contenido("name='description'")).toBe('Comprá tus entradas online.');
    expect(contenido("property='og:type'")).toBe('website');
    expect(contenido("name='twitter:card'")).toBe('summary');
    expect(document.head.querySelector("link[rel='canonical']")?.getAttribute('href')).toContain(
      document.location.origin,
    );
  });

  it('evento() setea Open Graph con imagen absoluta, descripción sin HTML y recortada', () => {
    seo.evento({
      nombre: 'Festival 2027',
      descripcion: '<p>Tres   días de <b>música</b>&nbsp;' + 'x'.repeat(200) + '</p>',
      imagenUrl: 'uploads/tic_evento/1.jpg',
      url: '/evento/festival-2027',
    });
    expect(title.getTitle()).toBe('Festival 2027 | Canela Tickets');
    expect(contenido("property='og:title'")).toBe('Festival 2027 | Canela Tickets');
    expect(contenido("property='og:type'")).toBe('event');
    expect(contenido("property='og:image'")).toBe(
      `${document.location.origin}/uploads/tic_evento/1.jpg`,
    );
    expect(contenido("property='og:url'")).toBe(`${document.location.origin}/evento/festival-2027`);
    expect(contenido("name='twitter:card'")).toBe('summary_large_image');
    const descripcion = contenido("property='og:description'") ?? '';
    expect(descripcion.startsWith('Tres días de música')).toBe(true);
    expect(descripcion).not.toContain('<');
    expect(descripcion.length).toBeLessThanOrEqual(160);
  });

  it('limpiar() vuelve a la marca y saca la imagen', () => {
    seo.evento({ nombre: 'Show', imagenUrl: 'https://cdn.test/a.jpg', url: '/evento/show' });
    seo.limpiar();
    expect(title.getTitle()).toBe('Canela Tickets');
    expect(meta.getTag("property='og:image'")).toBeNull();
    expect(contenido("property='og:type'")).toBe('website');
  });
});
