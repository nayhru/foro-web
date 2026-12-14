// Formas de los JSON que devuelven los microservicios (tal cual vienen del backend)

export interface LoginRespuesta {
  token: string;
  tipo: string;
  expiraEnMinutos: number;
  usuarioId: number;
  nombreUsuario: string;
  rol: string;
}

export interface UsuarioApi {
  id: number;
  nombreUsuario: string;
  correo: string;
  nombreCompleto: string;
  activo: boolean;
  fechaRegistro: string;
  rol: string;
}

export interface UsuarioNuevoApi {
  nombreUsuario: string;
  correo: string;
  clave: string;
  nombreCompleto: string;
}

export interface UsuarioCambiosApi {
  correo: string;
  nombreCompleto: string;
  clave?: string;
  claveActual?: string;
  rolId?: number;
  activo?: boolean;
}

export interface RolApi {
  id: number;
  nombre: string;
  descripcion?: string;
}

export interface CodigoRecuperacionApi {
  mensaje: string;
  codigo: string;
  expiraEnMinutos: number;
}

export interface MensajeApi {
  mensaje: string;
}

export interface CategoriaApi {
  id: number;
  nombre: string;
  descripcion: string | null;
  icono?: string | null;
}

export interface CategoriaCambiosApi {
  nombre: string;
  descripcion: string;
  icono: string;
}

export interface TemaApi {
  id: number;
  titulo: string;
  contenido: string;
  categoriaId: number;
  categoria: string;
  usuarioId: number;
  autor: string;
  fechaCreacion: string;
  fechaActualizacion: string | null;
  lena?: number[];
}

export interface TemaCambiosApi {
  titulo: string;
  contenido: string;
  categoriaId: number;
}

export interface ComentarioApi {
  id: number;
  temaId: number;
  contenido: string;
  usuarioId: number;
  autor: string;
  fechaCreacion: string;
  fechaActualizacion: string | null;
}

export type TipoContenidoApi = 'TEMA' | 'COMENTARIO';
export type EstadoReporteApi = 'PENDIENTE' | 'RESUELTO' | 'DESCARTADO';

export interface ReporteApi {
  id: number;
  tipoContenido: TipoContenidoApi;
  idContenido: number;
  motivo: string;
  usuarioId: number;
  autorReporte: string;
  estado: EstadoReporteApi;
  fechaCreacion: string;
}

export interface SancionNuevaApi {
  tipoContenido: TipoContenidoApi;
  idContenido: number;
  tipoSancion: 'OCULTAR' | 'ADVERTENCIA' | 'ELIMINAR';
  motivo: string;
  reporteId?: number;
}

export interface SancionApi {
  id: number;
  tipoContenido: TipoContenidoApi;
  idContenido: number;
  tipoSancion: string;
  motivo: string;
  moderador: string;
  activa: boolean;
  fechaCreacion: string;
}

export interface ContenidoBaneadoApi {
  tipoContenido: TipoContenidoApi;
  idContenido: number;
  sancionId: number;
  motivo: string;
}

export interface ErrorApi {
  estado?: number;
  error?: string;
  mensaje?: string;
  detalles?: Record<string, string>;
}
