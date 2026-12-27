import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  const eventos = new Subject<unknown>();
  let servicio: AnalyticsService;
  let document: Document;
  const idOriginal = environment.googleAnalytics;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: { events: eventos.asObservable() } }],
    });
    document = TestBed.inject(DOCUMENT);
    delete window.gtag;
    delete window.dataLayer;
    document.head.querySelectorAll('script[src*="googletagmanager"]').forEach((s) => s.remove());
  });

  afterEach(() => {
    environment.googleAnalytics = idOriginal;
  });

  it('sin id no carga nada y los eventos son inocuos', () => {
    environment.googleAnalytics = '';
    servicio = TestBed.inject(AnalyticsService);
    servicio.iniciar();
    servicio.verEvento('festival');
    expect(servicio.habilitado).toBe(false);
    expect(document.head.querySelector('script[src*="googletagmanager"]')).toBeNull();
    expect(window.gtag).toBeUndefined();
  });

  it('con id carga gtag.js una sola vez, configura sin page_view automático y manda page_view por navegación', () => {
    environment.googleAnalytics = 'G-TEST123';
    servicio = TestBed.inject(AnalyticsService);
    servicio.iniciar();
    servicio.iniciar();
    const scripts = document.head.querySelectorAll('script[src*="googletagmanager"]');
    expect(scripts.length).toBe(1);
    expect(scripts[0].getAttribute('src')).toContain('id=G-TEST123');
    const capa = window.dataLayer as IArguments[];
    expect(Array.from(capa[1])).toEqual(['config', 'G-TEST123', { send_page_view: false }]);

    eventos.next(new NavigationEnd(1, '/home', '/home'));
    const ultimo = Array.from(capa[capa.length - 1]);
    expect(ultimo[0]).toBe('event');
    expect(ultimo[1]).toBe('page_view');
    expect(ultimo[2]).toEqual(expect.objectContaining({ page_path: '/home' }));
  });

  it('los eventos del embudo salen con sus parámetros', () => {
    environment.googleAnalytics = 'G-TEST123';
    servicio = TestBed.inject(AnalyticsService);
    servicio.iniciar();
    servicio.compraFinalizada('uuid-venta', 15000);
    const capa = window.dataLayer as IArguments[];
    expect(Array.from(capa[capa.length - 1])).toEqual([
      'event',
      'purchase',
      { transaction_id: 'uuid-venta', value: 15000, currency: 'ARS' },
    ]);
  });
});
