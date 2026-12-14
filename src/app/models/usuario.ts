import { Rol } from './rol';

export interface Usuario {
  id: number;
  username: string;
  email: string;
  nombreCompleto: string;
  rol: Rol;
  activo: boolean;
  fechaRegistro: string;
}

// Datos públicos del autor de un tema (lo que se puede saber sin ser administrador)
export interface Autor {
  id: number;
  username: string;
  nombreCompleto: string;
  rol?: Rol;
  fechaRegistro?: string;
}
