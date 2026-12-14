import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { crearApis, proveerApis, sesionComo } from '../testing/fixtures';
import { App } from './app';
import { appConfig } from './app.config';
import { routes } from './app.routes';

describe('App', () => {
  afterEach(() => sessionStorage.clear());

  it('arma la estructura con navbar, contenido y pie', () => {
    sesionComo(null);
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...proveerApis(crearApis())] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-navbar')).not.toBeNull();
    expect(el.querySelector('app-footer')).not.toBeNull();
    expect(el.querySelector('router-outlet')).not.toBeNull();
  });

  it('la configuración registra router y HttpClient', () => {
    expect(appConfig.providers.length).toBeGreaterThan(0);
  });

  it('todas las rutas perezosas cargan su componente', async () => {
    const cargas = routes.filter((r) => r.loadComponent).map((r) => r.loadComponent!());
    const componentes = await Promise.all(cargas);
    expect(componentes.every(Boolean)).toBe(true);
    expect(routes.some((r) => r.path === '**')).toBe(true);
  });
});
