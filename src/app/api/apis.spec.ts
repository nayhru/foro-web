import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ForoApi } from './foro.api';
import { ModeracionApi } from './moderacion.api';
import { UsuariosApi } from './usuarios.api';

describe('Clientes HTTP de los microservicios', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function espera(metodo: string, url: string, cuerpo?: unknown) {
    const req = http.expectOne(url);
    expect(req.request.method).toBe(metodo);
    if (cuerpo !== undefined) expect(req.request.body).toEqual(cuerpo);
    req.flush({});
  }

  it('UsuariosApi llama a ms-usuarios con las rutas correctas', () => {
    const api = TestBed.inject(UsuariosApi);
    api.login('pepe', 'Clave123!').subscribe();
    espera('POST', '/api/auth/login', { nombreUsuario: 'pepe', clave: 'Clave123!' });
    api.solicitarCodigo('a@b.cl').subscribe();
    espera('POST', '/api/auth/recuperar', { correo: 'a@b.cl' });
    api.restablecerClave('a@b.cl', '123456', 'Nueva123!').subscribe();
    const req = http.expectOne('/api/auth/restablecer');
    expect(req.request.method).toBe('POST');
    req.flush({});
    api.listar().subscribe();
    espera('GET', '/api/usuarios');
    api.obtener(3).subscribe();
    espera('GET', '/api/usuarios/3');
    const nuevo = { nombreUsuario: 'x', correo: 'x@x.cl', nombreCompleto: 'X', clave: 'Clave123!' };
    api.crear(nuevo).subscribe();
    espera('POST', '/api/usuarios', nuevo);
    api.actualizar(3, { correo: 'x@x.cl', nombreCompleto: 'X' }).subscribe();
    espera('PUT', '/api/usuarios/3', { correo: 'x@x.cl', nombreCompleto: 'X' });
    api.roles().subscribe();
    espera('GET', '/api/roles');
  });

  it('ForoApi llama a ms-foro con las rutas correctas', () => {
    const api = TestBed.inject(ForoApi);
    const cat = { nombre: 'Cat', descripcion: 'Desc', icono: 'bi-cpu' };
    const tema = { titulo: 'T', contenido: 'C', categoriaId: 1 };
    api.categorias().subscribe();
    espera('GET', '/api/categorias');
    api.crearCategoria(cat).subscribe();
    espera('POST', '/api/categorias', cat);
    api.editarCategoria(1, cat).subscribe();
    espera('PUT', '/api/categorias/1', cat);
    api.eliminarCategoria(1).subscribe();
    espera('DELETE', '/api/categorias/1');
    api.temas().subscribe();
    espera('GET', '/api/temas');
    api.crearTema(tema).subscribe();
    espera('POST', '/api/temas', tema);
    api.editarTema(2, tema).subscribe();
    espera('PUT', '/api/temas/2', tema);
    api.eliminarTema(2).subscribe();
    espera('DELETE', '/api/temas/2');
    api.echarLena(2).subscribe();
    espera('POST', '/api/temas/2/lena', {});
    api.quitarLena(2).subscribe();
    espera('DELETE', '/api/temas/2/lena');
    api.comentarios().subscribe();
    espera('GET', '/api/comentarios');
    api.comentar(2, 'Hola').subscribe();
    espera('POST', '/api/comentarios', { temaId: 2, contenido: 'Hola' });
    api.editarComentario(5, 'Chao').subscribe();
    espera('PUT', '/api/comentarios/5', { contenido: 'Chao' });
    api.eliminarComentario(5).subscribe();
    espera('DELETE', '/api/comentarios/5');
  });

  it('ModeracionApi llama a ms-moderacion con las rutas correctas', () => {
    const api = TestBed.inject(ModeracionApi);
    api.baneados().subscribe();
    espera('GET', '/api/sanciones/baneados');
    api.reportes().subscribe();
    espera('GET', '/api/reportes');
    api.reportar('TEMA', 4, 'Motivo largo').subscribe();
    espera('POST', '/api/reportes', { tipoContenido: 'TEMA', idContenido: 4, motivo: 'Motivo largo' });
    api.cambiarEstadoReporte(7, 'RESUELTO').subscribe();
    espera('PUT', '/api/reportes/7', { estado: 'RESUELTO' });
    const sancion = { tipoContenido: 'TEMA' as const, idContenido: 4, tipoSancion: 'OCULTAR' as const, motivo: 'Motivo largo' };
    api.sancionar(sancion).subscribe();
    espera('POST', '/api/sanciones', sancion);
    api.revocar(8).subscribe();
    espera('PUT', '/api/sanciones/8/revocar', {});
  });
});
