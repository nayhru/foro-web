import { HttpErrorResponse } from '@angular/common/http';
import { Categoria, Comentario, Reporte, Rol, ROLES, Tema, Usuario } from '../models';
import {
  CategoriaApi,
  ComentarioApi,
  ContenidoBaneadoApi,
  ErrorApi,
  ReporteApi,
  TemaApi,
  UsuarioApi,
} from './api.models';

export const ICONO_POR_DEFECTO = 'bi-chat-square-text';

// Clave "TEMA-5" o "COMENTARIO-9" para buscar rápido si algo está baneado
export function claveContenido(tipo: string, id: number): string {
  return `${tipo}-${id}`;
}

export function aRol(nombre: string | null | undefined): Rol {
  const rol = (nombre ?? '').toUpperCase().replace(/^ROLE_/, '') as Rol;
  return ROLES.includes(rol) ? rol : 'USUARIO';
}

export function aUsuario(u: UsuarioApi): Usuario {
  return {
    id: u.id,
    username: u.nombreUsuario,
    email: u.correo,
    nombreCompleto: u.nombreCompleto,
    rol: aRol(u.rol),
    activo: u.activo !== false,
    fechaRegistro: u.fechaRegistro,
  };
}

export function aCategoria(c: CategoriaApi): Categoria {
  return {
    id: c.id,
    nombre: c.nombre,
    descripcion: c.descripcion ?? '',
    icono: c.icono || ICONO_POR_DEFECTO,
  };
}

// Solo cuenta como edición si la fecha de actualización es distinta a la de creación
function fechaEdicion(creacion: string, actualizacion: string | null): string | undefined {
  return actualizacion && actualizacion !== creacion ? actualizacion : undefined;
}

export function aTema(t: TemaApi, baneados: Map<string, ContenidoBaneadoApi>): Tema {
  const baneo = baneados.get(claveContenido('TEMA', t.id));
  return {
    id: t.id,
    titulo: t.titulo,
    contenido: t.contenido,
    categoriaId: t.categoriaId,
    autorId: t.usuarioId,
    autorUsername: t.autor,
    fechaCreacion: t.fechaCreacion,
    fechaEdicion: fechaEdicion(t.fechaCreacion, t.fechaActualizacion),
    baneado: !!baneo,
    motivoBaneo: baneo?.motivo,
    lena: t.lena ?? [],
  };
}

export function aComentario(c: ComentarioApi, baneados: Map<string, ContenidoBaneadoApi>): Comentario {
  const baneo = baneados.get(claveContenido('COMENTARIO', c.id));
  return {
    id: c.id,
    temaId: c.temaId,
    autorId: c.usuarioId,
    autorUsername: c.autor,
    contenido: c.contenido,
    fecha: c.fechaCreacion,
    fechaEdicion: fechaEdicion(c.fechaCreacion, c.fechaActualizacion),
    baneado: !!baneo,
    motivoBaneo: baneo?.motivo,
  };
}

export function aReporte(r: ReporteApi): Reporte {
  return {
    id: r.id,
    tipo: r.tipoContenido,
    contenidoId: r.idContenido,
    usuarioId: r.usuarioId,
    reportadoPor: r.autorReporte,
    motivo: r.motivo,
    fecha: r.fechaCreacion,
    estado: r.estado,
  };
}

export function mapaBaneados(lista: ContenidoBaneadoApi[]): Map<string, ContenidoBaneadoApi> {
  return new Map(lista.map((b) => [claveContenido(b.tipoContenido, b.idContenido), b]));
}

// Convierte cualquier error HTTP en un mensaje entendible para la persona
export function mensajeDeError(error: unknown, porDefecto = 'Ocurrió un error inesperado.'): string {
  if (!(error instanceof HttpErrorResponse)) return porDefecto;
  if (error.status === 0) return 'No se pudo conectar con el servidor. Revisa que los microservicios estén arriba.';
  const cuerpo = (error.error ?? {}) as ErrorApi;
  const detalle = cuerpo.detalles ? Object.values(cuerpo.detalles)[0] : undefined;
  if (detalle) return detalle;
  if (cuerpo.mensaje) return cuerpo.mensaje;
  if (error.status === 403) return 'No tienes permiso para realizar esta acción.';
  if (error.status === 404) return 'El recurso solicitado no existe.';
  return porDefecto;
}
