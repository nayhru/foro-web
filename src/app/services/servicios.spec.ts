import { TestBed } from '@angular/core/testing';
import { sesionComo, usuario } from '../../testing/fixtures';
import { AlmacenamientoService } from './almacenamiento.service';
import { NotificacionService } from './notificacion.service';
import { SesionService } from './sesion.service';

describe('AlmacenamientoService', () => {
  let servicio: AlmacenamientoService;

  beforeEach(() => {
    sessionStorage.clear();
    servicio = TestBed.inject(AlmacenamientoService);
  });

  afterEach(() => vi.restoreAllMocks());

  it('guarda, lee y borra con prefijo', () => {
    servicio.guardar('x', { a: 1 });
    expect(sessionStorage.getItem('lafogata.x')).toBe('{"a":1}');
    expect(servicio.leer('x')).toEqual({ a: 1 });
    servicio.borrar('x');
    expect(servicio.leer('x')).toBeNull();
  });

  it('devuelve null si el contenido no es JSON válido', () => {
    sessionStorage.setItem('lafogata.malo', '{no-json');
    expect(servicio.leer('malo')).toBeNull();
  });

  it('sigue funcionando si el navegador bloquea el almacenamiento', () => {
    const proto = Object.getPrototypeOf(sessionStorage);
    vi.spyOn(proto, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(proto, 'removeItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect(() => servicio.guardar('x', 1)).not.toThrow();
    expect(() => servicio.borrar('x')).not.toThrow();
  });
});

describe('NotificacionService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('muestra notificaciones de cada tipo y las cierra solas', () => {
    const servicio = TestBed.inject(NotificacionService);
    servicio.mostrar('hola');
    servicio.exito('bien');
    servicio.error('mal');
    expect(servicio.notificaciones().map((n) => n.tipo)).toEqual(['info', 'exito', 'error']);
    servicio.cerrar(servicio.notificaciones()[0].id);
    expect(servicio.notificaciones().length).toBe(2);
    vi.advanceTimersByTime(4500);
    expect(servicio.notificaciones()).toEqual([]);
  });
});

describe('SesionService', () => {
  afterEach(() => sessionStorage.clear());

  it('parte sin sesión', () => {
    sesionComo(null);
    const sesion = TestBed.inject(SesionService);
    expect(sesion.estaAutenticado()).toBe(false);
    expect(sesion.token()).toBeNull();
    expect(sesion.rol()).toBeNull();
    expect(sesion.tienePrivilegio('PUBLICAR')).toBe(false);
    sesion.actualizarUsuario(usuario(3));
    expect(sesion.usuarioActual()).toBeNull();
  });

  it('recupera la sesión guardada y revisa privilegios del rol', () => {
    sesionComo(3);
    const sesion = TestBed.inject(SesionService);
    expect(sesion.token()).toBe('token-prueba');
    expect(sesion.rol()).toBe('USUARIO');
    expect(sesion.tienePrivilegio('PUBLICAR')).toBe(true);
    expect(sesion.tienePrivilegio('MODERAR')).toBe(false);
  });

  it('inicia, actualiza y cierra la sesión', () => {
    sesionComo(null);
    const sesion = TestBed.inject(SesionService);
    sesion.iniciar('abc', usuario(1));
    expect(sesion.rol()).toBe('ADMIN');
    expect(JSON.parse(sessionStorage.getItem('lafogata.sesion')!).token).toBe('abc');
    sesion.actualizarUsuario({ ...usuario(1), nombreCompleto: 'Otro Nombre' });
    expect(sesion.usuarioActual()?.nombreCompleto).toBe('Otro Nombre');
    expect(sesion.token()).toBe('abc');
    sesion.cerrar();
    expect(sesion.estaAutenticado()).toBe(false);
    expect(sessionStorage.getItem('lafogata.sesion')).toBeNull();
  });
});
