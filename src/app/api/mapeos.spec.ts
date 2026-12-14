import { HttpErrorResponse } from '@angular/common/http';
import { BANEADOS_API, COMENTARIOS_API, REPORTES_API, TEMAS_API, USUARIOS_API } from '../../testing/fixtures';
import {
  aCategoria,
  aComentario,
  aReporte,
  aRol,
  aTema,
  aUsuario,
  claveContenido,
  ICONO_POR_DEFECTO,
  mapaBaneados,
  mensajeDeError,
} from './mapeos';

describe('mapeos entre la API y el modelo del front', () => {
  const baneados = mapaBaneados(BANEADOS_API);

  it('arma la clave de contenido', () => {
    expect(claveContenido('TEMA', 5)).toBe('TEMA-5');
  });

  it('convierte nombres de rol y usa USUARIO por defecto', () => {
    expect(aRol('ROLE_admin')).toBe('ADMIN');
    expect(aRol('moderador')).toBe('MODERADOR');
    expect(aRol('desconocido')).toBe('USUARIO');
    expect(aRol(null)).toBe('USUARIO');
    expect(aRol(undefined)).toBe('USUARIO');
  });

  it('convierte usuarios y trata activo distinto de false como activo', () => {
    const u = aUsuario(USUARIOS_API[0]);
    expect(u).toEqual({
      id: 1,
      username: 'admin',
      email: 'admin@fogata.cl',
      nombreCompleto: 'Ana Admin',
      rol: 'ADMIN',
      activo: true,
      fechaRegistro: '2026-01-01T10:00:00',
    });
    expect(aUsuario(USUARIOS_API[3]).activo).toBe(false);
    expect(aUsuario({ ...USUARIOS_API[0], activo: undefined as unknown as boolean }).activo).toBe(true);
  });

  it('convierte categorías con valores por defecto', () => {
    expect(aCategoria({ id: 1, nombre: 'A', descripcion: null })).toEqual({
      id: 1,
      nombre: 'A',
      descripcion: '',
      icono: ICONO_POR_DEFECTO,
    });
    expect(aCategoria({ id: 2, nombre: 'B', descripcion: 'd', icono: 'bi-cpu' }).icono).toBe('bi-cpu');
  });

  it('convierte temas, marca baneos y solo registra ediciones reales', () => {
    const normal = aTema(TEMAS_API[0], baneados);
    expect(normal.baneado).toBe(false);
    expect(normal.fechaEdicion).toBeUndefined();
    expect(normal.lena).toEqual([1, 2]);
    expect(aTema(TEMAS_API[1], baneados).fechaEdicion).toBe('2026-03-05T10:00:00');
    const sinLena = aTema(TEMAS_API[2], baneados);
    expect(sinLena.lena).toEqual([]);
    expect(sinLena.fechaEdicion).toBeUndefined();
    const baneado = aTema(TEMAS_API[3], baneados);
    expect(baneado.baneado).toBe(true);
    expect(baneado.motivoBaneo).toBe('Lenguaje ofensivo');
  });

  it('convierte comentarios y marca baneos', () => {
    expect(aComentario(COMENTARIOS_API[0], baneados).baneado).toBe(false);
    expect(aComentario(COMENTARIOS_API[1], baneados).fechaEdicion).toBe('2026-03-02T11:00:00');
    const b = aComentario(COMENTARIOS_API[2], baneados);
    expect(b.baneado).toBe(true);
    expect(b.motivoBaneo).toBe('Spam');
  });

  it('convierte reportes', () => {
    expect(aReporte(REPORTES_API[0])).toEqual({
      id: 200,
      tipo: 'TEMA',
      contenidoId: 10,
      usuarioId: 2,
      reportadoPor: 'mod',
      motivo: 'Fuera de tema total',
      fecha: '2026-03-06T10:00:00',
      estado: 'PENDIENTE',
    });
  });

  describe('mensajeDeError', () => {
    const http = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

    it('usa el mensaje por defecto si no es un error HTTP', () => {
      expect(mensajeDeError(new Error('x'), 'defecto')).toBe('defecto');
      expect(mensajeDeError('x')).toBe('Ocurrió un error inesperado.');
    });

    it('avisa cuando no hay conexión', () => {
      expect(mensajeDeError(http(0))).toContain('No se pudo conectar');
    });

    it('prioriza el primer detalle de validación y luego el mensaje', () => {
      expect(mensajeDeError(http(400, { detalles: { titulo: 'Título muy corto' }, mensaje: 'm' }))).toBe(
        'Título muy corto',
      );
      expect(mensajeDeError(http(400, { mensaje: 'Algo salió mal' }))).toBe('Algo salió mal');
      expect(mensajeDeError(http(400, { detalles: {} }), 'defecto')).toBe('defecto');
    });

    it('traduce 403 y 404, y si no usa el mensaje por defecto', () => {
      expect(mensajeDeError(http(403))).toBe('No tienes permiso para realizar esta acción.');
      expect(mensajeDeError(http(404))).toBe('El recurso solicitado no existe.');
      expect(mensajeDeError(http(500), 'defecto')).toBe('defecto');
    });
  });
});
