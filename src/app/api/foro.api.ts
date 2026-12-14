import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CategoriaApi,
  CategoriaCambiosApi,
  ComentarioApi,
  TemaApi,
  TemaCambiosApi,
} from './api.models';

// Cliente del microservicio del foro (ms-foro): categorías, temas, comentarios y leña
@Injectable({ providedIn: 'root' })
export class ForoApi {
  private readonly http = inject(HttpClient);

  categorias(): Observable<CategoriaApi[]> {
    return this.http.get<CategoriaApi[]>('/api/categorias');
  }

  crearCategoria(datos: CategoriaCambiosApi): Observable<CategoriaApi> {
    return this.http.post<CategoriaApi>('/api/categorias', datos);
  }

  editarCategoria(id: number, datos: CategoriaCambiosApi): Observable<CategoriaApi> {
    return this.http.put<CategoriaApi>(`/api/categorias/${id}`, datos);
  }

  eliminarCategoria(id: number): Observable<void> {
    return this.http.delete<void>(`/api/categorias/${id}`);
  }

  temas(): Observable<TemaApi[]> {
    return this.http.get<TemaApi[]>('/api/temas');
  }

  crearTema(datos: TemaCambiosApi): Observable<TemaApi> {
    return this.http.post<TemaApi>('/api/temas', datos);
  }

  editarTema(id: number, datos: TemaCambiosApi): Observable<TemaApi> {
    return this.http.put<TemaApi>(`/api/temas/${id}`, datos);
  }

  eliminarTema(id: number): Observable<void> {
    return this.http.delete<void>(`/api/temas/${id}`);
  }

  echarLena(temaId: number): Observable<TemaApi> {
    return this.http.post<TemaApi>(`/api/temas/${temaId}/lena`, {});
  }

  quitarLena(temaId: number): Observable<TemaApi> {
    return this.http.delete<TemaApi>(`/api/temas/${temaId}/lena`);
  }

  comentarios(): Observable<ComentarioApi[]> {
    return this.http.get<ComentarioApi[]>('/api/comentarios');
  }

  comentar(temaId: number, contenido: string): Observable<ComentarioApi> {
    return this.http.post<ComentarioApi>('/api/comentarios', { temaId, contenido });
  }

  editarComentario(id: number, contenido: string): Observable<ComentarioApi> {
    return this.http.put<ComentarioApi>(`/api/comentarios/${id}`, { contenido });
  }

  eliminarComentario(id: number): Observable<void> {
    return this.http.delete<void>(`/api/comentarios/${id}`);
  }
}
