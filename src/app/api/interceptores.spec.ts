import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { sesionComo } from '../../testing/fixtures';
import { NotificacionService } from '../services/notificacion.service';
import { SesionService } from '../services/sesion.service';
import { sesionExpiradaInterceptor, tokenInterceptor } from './interceptores';

describe('interceptores HTTP', () => {
  let http: HttpClient;
  let controlador: HttpTestingController;
  let router: Router;

  function preparar(idUsuario: number | null) {
    sesionComo(idUsuario);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([tokenInterceptor, sesionExpiradaInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controlador = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  }

  afterEach(() => {
    controlador.verify();
    sessionStorage.clear();
  });

  it('agrega el token Bearer a las llamadas /api/ cuando hay sesión', () => {
    preparar(3);
    http.get('/api/temas').subscribe();
    expect(controlador.expectOne('/api/temas').request.headers.get('Authorization')).toBe('Bearer token-prueba');
    http.get('/assets/x.json').subscribe();
    expect(controlador.expectOne('/assets/x.json').request.headers.has('Authorization')).toBe(false);
  });

  it('no agrega token sin sesión', () => {
    preparar(null);
    http.get('/api/temas').subscribe();
    expect(controlador.expectOne('/api/temas').request.headers.has('Authorization')).toBe(false);
  });

  it('cierra la sesión y manda al login cuando el token venció (401)', () => {
    preparar(3);
    const error = vi.fn();
    http.get('/api/temas').subscribe({ error });
    controlador.expectOne('/api/temas').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(error).toHaveBeenCalled();
    expect(TestBed.inject(SesionService).estaAutenticado()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
    expect(TestBed.inject(NotificacionService).notificaciones()[0].mensaje).toContain('sesión expiró');
  });

  it('no cierra la sesión por un 401 del login ni por otros errores', () => {
    preparar(3);
    const error = vi.fn();
    http.post('/api/auth/login', {}).subscribe({ error });
    controlador.expectOne('/api/auth/login').flush(null, { status: 401, statusText: 'Unauthorized' });
    http.get('/api/temas').subscribe({ error });
    controlador.expectOne('/api/temas').flush(null, { status: 500, statusText: 'Error' });
    expect(error).toHaveBeenCalledTimes(2);
    expect(TestBed.inject(SesionService).estaAutenticado()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('no hace nada con un 401 si ya no había sesión', () => {
    preparar(null);
    http.get('/api/temas').subscribe({ error: () => undefined });
    controlador.expectOne('/api/temas').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
