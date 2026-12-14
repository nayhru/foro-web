import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { crearApis, proveerApis, sesionComo } from '../../testing/fixtures';
import { autenticadoGuard, invitadoGuard, rolGuard } from './auth.guards';

describe('guards de autenticación y rol', () => {
  const estado = { url: '/perfil' } as RouterStateSnapshot;
  const ruta = (roles?: string[]) => ({ data: roles ? { roles } : {} }) as unknown as ActivatedRouteSnapshot;

  function preparar(id: number | null) {
    sesionComo(id);
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...proveerApis(crearApis())] });
  }

  const correr = (guard: typeof autenticadoGuard, r = ruta()) =>
    TestBed.runInInjectionContext(() => guard(r, estado));
  const url = (valor: unknown) => TestBed.inject(Router).serializeUrl(valor as UrlTree);

  afterEach(() => sessionStorage.clear());

  it('autenticadoGuard manda al login con la URL de vuelta si no hay sesión', () => {
    preparar(null);
    expect(url(correr(autenticadoGuard))).toBe('/login?volver=%2Fperfil');
  });

  it('autenticadoGuard deja pasar con sesión', () => {
    preparar(3);
    expect(correr(autenticadoGuard)).toBe(true);
  });

  it('invitadoGuard solo deja pasar a quien no inició sesión', () => {
    preparar(null);
    expect(correr(invitadoGuard)).toBe(true);
    TestBed.resetTestingModule();
    preparar(3);
    expect(url(correr(invitadoGuard))).toBe('/');
  });

  it('rolGuard revisa el rol de la ruta', () => {
    preparar(null);
    expect(url(correr(rolGuard, ruta(['ADMIN'])))).toBe('/login?volver=%2Fperfil');
    TestBed.resetTestingModule();
    preparar(3);
    expect(url(correr(rolGuard, ruta(['ADMIN'])))).toBe('/sin-permiso');
    expect(url(correr(rolGuard, ruta()))).toBe('/sin-permiso');
    TestBed.resetTestingModule();
    preparar(1);
    expect(correr(rolGuard, ruta(['ADMIN']))).toBe(true);
  });
});
