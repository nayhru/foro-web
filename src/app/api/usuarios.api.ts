import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CodigoRecuperacionApi,
  LoginRespuesta,
  MensajeApi,
  RolApi,
  UsuarioApi,
  UsuarioCambiosApi,
  UsuarioNuevoApi,
} from './api.models';

// Cliente del microservicio de usuarios (ms-usuarios): login, cuentas y roles
@Injectable({ providedIn: 'root' })
export class UsuariosApi {
  private readonly http = inject(HttpClient);

  login(nombreUsuario: string, clave: string): Observable<LoginRespuesta> {
    return this.http.post<LoginRespuesta>('/api/auth/login', { nombreUsuario, clave });
  }

  solicitarCodigo(correo: string): Observable<CodigoRecuperacionApi> {
    return this.http.post<CodigoRecuperacionApi>('/api/auth/recuperar', { correo });
  }

  restablecerClave(correo: string, codigo: string, nuevaClave: string): Observable<MensajeApi> {
    return this.http.post<MensajeApi>('/api/auth/restablecer', { correo, codigo, nuevaClave });
  }

  listar(): Observable<UsuarioApi[]> {
    return this.http.get<UsuarioApi[]>('/api/usuarios');
  }

  obtener(id: number): Observable<UsuarioApi> {
    return this.http.get<UsuarioApi>(`/api/usuarios/${id}`);
  }

  crear(datos: UsuarioNuevoApi): Observable<UsuarioApi> {
    return this.http.post<UsuarioApi>('/api/usuarios', datos);
  }

  actualizar(id: number, cambios: UsuarioCambiosApi): Observable<UsuarioApi> {
    return this.http.put<UsuarioApi>(`/api/usuarios/${id}`, cambios);
  }

  roles(): Observable<RolApi[]> {
    return this.http.get<RolApi[]>('/api/roles');
  }
}
