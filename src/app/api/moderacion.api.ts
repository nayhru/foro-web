import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ContenidoBaneadoApi,
  EstadoReporteApi,
  ReporteApi,
  SancionApi,
  SancionNuevaApi,
  TipoContenidoApi,
} from './api.models';

// Cliente del microservicio de moderación (ms-moderacion): reportes y sanciones
@Injectable({ providedIn: 'root' })
export class ModeracionApi {
  private readonly http = inject(HttpClient);

  baneados(): Observable<ContenidoBaneadoApi[]> {
    return this.http.get<ContenidoBaneadoApi[]>('/api/sanciones/baneados');
  }

  reportes(): Observable<ReporteApi[]> {
    return this.http.get<ReporteApi[]>('/api/reportes');
  }

  reportar(tipoContenido: TipoContenidoApi, idContenido: number, motivo: string): Observable<ReporteApi> {
    return this.http.post<ReporteApi>('/api/reportes', { tipoContenido, idContenido, motivo });
  }

  cambiarEstadoReporte(id: number, estado: EstadoReporteApi): Observable<ReporteApi> {
    return this.http.put<ReporteApi>(`/api/reportes/${id}`, { estado });
  }

  sancionar(datos: SancionNuevaApi): Observable<SancionApi> {
    return this.http.post<SancionApi>('/api/sanciones', datos);
  }

  revocar(sancionId: number): Observable<SancionApi> {
    return this.http.put<SancionApi>(`/api/sanciones/${sancionId}/revocar`, {});
  }
}
