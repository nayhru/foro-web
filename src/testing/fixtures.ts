import { HttpErrorResponse } from '@angular/common/http';
import { Provider } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import {
  CategoriaApi,
  ComentarioApi,
  ContenidoBaneadoApi,
  ReporteApi,
  RolApi,
  TemaApi,
  UsuarioApi,
} from '../app/api/api.models';
import { ForoApi } from '../app/api/foro.api';
import { ModeracionApi } from '../app/api/moderacion.api';
import { UsuariosApi } from '../app/api/usuarios.api';
import { Rol, Usuario } from '../app/models';

// Datos de prueba compartidos por los specs del front

export const USUARIOS_API: UsuarioApi[] = [
  { id: 1, nombreUsuario: 'admin', correo: 'admin@fogata.cl', nombreCompleto: 'Ana Admin', activo: true, fechaRegistro: '2026-01-01T10:00:00', rol: 'ADMIN' },
  { id: 2, nombreUsuario: 'mod', correo: 'mod@fogata.cl', nombreCompleto: 'Mario Moderador', activo: true, fechaRegistro: '2026-01-02T10:00:00', rol: 'MODERADOR' },
  { id: 3, nombreUsuario: 'pepe', correo: 'pepe@fogata.cl', nombreCompleto: 'Pepe Pérez', activo: true, fechaRegistro: '2026-01-03T10:00:00', rol: 'USUARIO' },
  { id: 4, nombreUsuario: 'luz', correo: 'luz@fogata.cl', nombreCompleto: 'Luz Lagos', activo: false, fechaRegistro: '2026-01-04T10:00:00', rol: 'USUARIO' },
];

export const CATEGORIAS_API: CategoriaApi[] = [
  { id: 1, nombre: 'Tecnología', descripcion: 'Todo sobre tecnología', icono: 'bi-cpu' },
  { id: 2, nombre: 'Música', descripcion: null },
  { id: 3, nombre: 'Vacía', descripcion: 'Categoría sin temas', icono: 'bi-book' },
];

export const TEMAS_API: TemaApi[] = [
  { id: 10, titulo: 'Angular con signals', contenido: 'Cómo usar signals en Angular', categoriaId: 1, categoria: 'Tecnología', usuarioId: 3, autor: 'pepe', fechaCreacion: '2026-03-01T10:00:00', fechaActualizacion: '2026-03-01T10:00:00', lena: [1, 2] },
  { id: 11, titulo: 'Mejores discos', contenido: 'Rock chileno de los 90', categoriaId: 2, categoria: 'Música', usuarioId: 2, autor: 'mod', fechaCreacion: '2026-03-02T10:00:00', fechaActualizacion: '2026-03-05T10:00:00', lena: [3] },
  { id: 12, titulo: 'Spring Boot', contenido: 'Microservicios con Spring', categoriaId: 1, categoria: 'Tecnología', usuarioId: 99, autor: 'externo', fechaCreacion: '2026-03-03T10:00:00', fechaActualizacion: null },
  { id: 13, titulo: 'Tema baneado', contenido: 'Contenido ofensivo', categoriaId: 2, categoria: 'Música', usuarioId: 3, autor: 'pepe', fechaCreacion: '2026-03-04T10:00:00', fechaActualizacion: null, lena: [] },
];

export const COMENTARIOS_API: ComentarioApi[] = [
  { id: 100, temaId: 10, contenido: 'Muy buen aporte', usuarioId: 2, autor: 'mod', fechaCreacion: '2026-03-01T12:00:00', fechaActualizacion: '2026-03-01T12:00:00' },
  { id: 101, temaId: 10, contenido: 'Gracias por compartir', usuarioId: 3, autor: 'pepe', fechaCreacion: '2026-03-01T11:00:00', fechaActualizacion: '2026-03-02T11:00:00' },
  { id: 102, temaId: 10, contenido: 'Comentario baneado', usuarioId: 1, autor: 'admin', fechaCreacion: '2026-03-01T13:00:00', fechaActualizacion: '2026-03-01T13:00:00' },
  { id: 103, temaId: 13, contenido: 'En tema baneado', usuarioId: 2, autor: 'mod', fechaCreacion: '2026-03-04T13:00:00', fechaActualizacion: '2026-03-04T13:00:00' },
];

export const BANEADOS_API: ContenidoBaneadoApi[] = [
  { tipoContenido: 'TEMA', idContenido: 13, sancionId: 500, motivo: 'Lenguaje ofensivo' },
  { tipoContenido: 'COMENTARIO', idContenido: 102, sancionId: 501, motivo: 'Spam' },
];

export const REPORTES_API: ReporteApi[] = [
  { id: 200, tipoContenido: 'TEMA', idContenido: 10, motivo: 'Fuera de tema total', usuarioId: 2, autorReporte: 'mod', estado: 'PENDIENTE', fechaCreacion: '2026-03-06T10:00:00' },
  { id: 201, tipoContenido: 'TEMA', idContenido: 10, motivo: 'Otro reporte igual', usuarioId: 1, autorReporte: 'admin', estado: 'PENDIENTE', fechaCreacion: '2026-03-07T10:00:00' },
  { id: 202, tipoContenido: 'COMENTARIO', idContenido: 101, motivo: 'Comentario molesto', usuarioId: 1, autorReporte: 'admin', estado: 'PENDIENTE', fechaCreacion: '2026-03-05T10:00:00' },
  { id: 203, tipoContenido: 'COMENTARIO', idContenido: 999, motivo: 'Ya no existe esto', usuarioId: 1, autorReporte: 'admin', estado: 'PENDIENTE', fechaCreacion: '2026-03-04T10:00:00' },
  { id: 204, tipoContenido: 'TEMA', idContenido: 11, motivo: 'Ya resuelto antes', usuarioId: 1, autorReporte: 'admin', estado: 'RESUELTO', fechaCreacion: '2026-03-03T10:00:00' },
];

export const ROLES_API: RolApi[] = [
  { id: 1, nombre: 'ADMIN' },
  { id: 2, nombre: 'MODERADOR' },
  { id: 3, nombre: 'USUARIO' },
] as RolApi[];

export function usuario(id: number): Usuario {
  const u = USUARIOS_API.find((x) => x.id === id)!;
  return {
    id: u.id,
    username: u.nombreUsuario,
    email: u.correo,
    nombreCompleto: u.nombreCompleto,
    rol: u.rol as Rol,
    activo: u.activo,
    fechaRegistro: u.fechaRegistro,
  };
}

// Deja una sesión guardada antes de crear los servicios (así la lee SesionService al iniciar)
export function sesionComo(id: number | null): void {
  sessionStorage.clear();
  if (id !== null) {
    sessionStorage.setItem('lafogata.sesion', JSON.stringify({ token: 'token-prueba', usuario: usuario(id) }));
  }
}

export function errorHttp(status: number, error: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error, url: '/api/x' });
}

export const falla = (status = 500, error: unknown = null) => throwError(() => errorHttp(status, error));

export function crearApis() {
  const usuariosApi = {
    login: vi.fn(),
    solicitarCodigo: vi.fn(),
    restablecerClave: vi.fn(),
    listar: vi.fn(() => of(structuredClone(USUARIOS_API))),
    obtener: vi.fn((id: number) => of(structuredClone(USUARIOS_API.find((u) => u.id === id)!))),
    crear: vi.fn(),
    actualizar: vi.fn((id: number) => of(structuredClone(USUARIOS_API.find((u) => u.id === id)!))),
    roles: vi.fn(() => of(structuredClone(ROLES_API))),
  };
  const foroApi = {
    categorias: vi.fn(() => of(structuredClone(CATEGORIAS_API))),
    crearCategoria: vi.fn(() => of({ id: 9, nombre: 'Nueva', descripcion: 'Descripción nueva', icono: 'bi-book' })),
    editarCategoria: vi.fn(() => of(CATEGORIAS_API[0])),
    eliminarCategoria: vi.fn(() => of(undefined)),
    temas: vi.fn(() => of(structuredClone(TEMAS_API))),
    crearTema: vi.fn(() => of({ ...TEMAS_API[0], id: 50 })),
    editarTema: vi.fn(() => of(TEMAS_API[0])),
    eliminarTema: vi.fn(() => of(undefined)),
    echarLena: vi.fn((id: number) => of({ ...TEMAS_API.find((t) => t.id === id)!, lena: [1, 2, 3] })),
    quitarLena: vi.fn((id: number) => of({ ...TEMAS_API.find((t) => t.id === id)!, lena: [] })),
    comentarios: vi.fn(() => of(structuredClone(COMENTARIOS_API))),
    comentar: vi.fn(() => of({ ...COMENTARIOS_API[0], id: 150 })),
    editarComentario: vi.fn(() => of(COMENTARIOS_API[0])),
    eliminarComentario: vi.fn(() => of(undefined)),
  };
  const moderacionApi = {
    baneados: vi.fn(() => of(structuredClone(BANEADOS_API))),
    reportes: vi.fn(() => of(structuredClone(REPORTES_API))),
    reportar: vi.fn(() => of(REPORTES_API[0])),
    cambiarEstadoReporte: vi.fn(() => of(REPORTES_API[0])),
    sancionar: vi.fn(() => of({})),
    revocar: vi.fn(() => of({})),
  };
  return { usuariosApi, foroApi, moderacionApi };
}

export type Apis = ReturnType<typeof crearApis>;

export function proveerApis(apis: Apis): Provider[] {
  return [
    { provide: UsuariosApi, useValue: apis.usuariosApi },
    { provide: ForoApi, useValue: apis.foroApi },
    { provide: ModeracionApi, useValue: apis.moderacionApi },
  ];
}
