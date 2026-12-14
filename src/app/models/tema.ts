import { NivelFuego } from './fuego';

export interface Tema {
  id: number;
  titulo: string;
  contenido: string;
  categoriaId: number;
  autorId: number;
  autorUsername: string;
  fechaCreacion: string;
  fechaEdicion?: string;
  baneado: boolean;
  motivoBaneo?: string;
  // ids de los usuarios que le echaron leña
  lena: number[];
}

// Lo que muestran las vistas: el tema con los nombres ya resueltos
export interface TemaVista extends Tema {
  autor: string;
  categoria: string;
  categoriaIcono: string;
  totalComentarios: number;
  totalLena: number;
  nivel: NivelFuego;
}
