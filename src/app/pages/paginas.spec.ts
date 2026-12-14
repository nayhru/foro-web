import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { Apis, crearApis, falla, proveerApis, sesionComo } from '../../testing/fixtures';
import { ForoFacade } from '../facades/foro.facade';
import { AccesoDenegado } from './acceso-denegado/acceso-denegado';
import { Admin } from './admin/admin';
import { Login } from './login/login';
import { Moderacion } from './moderacion/moderacion';
import { NoEncontrada } from './no-encontrada/no-encontrada';
import { Perfil } from './perfil/perfil';
import { Recuperar } from './recuperar/recuperar';
import { Registro } from './registro/registro';
import { TemaDetalle } from './tema-detalle/tema-detalle';
import { TemaForm } from './tema-form/tema-form';
import { Temas } from './temas/temas';

// Acceso a lo protegido del componente desde la prueba
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Abierto = any;

let apis: Apis;
let router: Router;
let foro: ForoFacade;

async function preparar(idUsuario: number | null, ajustar?: (a: Apis) => void) {
  sesionComo(idUsuario);
  apis = crearApis();
  ajustar?.(apis);
  TestBed.configureTestingModule({ providers: [provideRouter([]), ...proveerApis(apis)] });
  router = TestBed.inject(Router);
  vi.spyOn(router, 'navigate').mockResolvedValue(true);
  vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  foro = TestBed.inject(ForoFacade);
  await foro.listo();
}

function montar(tipo: Type<unknown>, inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(tipo);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, p: fixture.componentInstance as Abierto };
}

const login = (id: number) =>
  of({ token: 'jwt', tipo: 'Bearer', expiraEnMinutos: 60, usuarioId: id, nombreUsuario: 'x', rol: 'USUARIO' });

afterEach(() => sessionStorage.clear());

describe('páginas estáticas', () => {
  it('muestran su mensaje', async () => {
    await preparar(null);
    expect(montar(AccesoDenegado).el.textContent).toContain('No tienes acceso');
    expect(montar(NoEncontrada).el.textContent).toContain('404');
  });
});

describe('Login', () => {
  it('no envía un formulario inválido', async () => {
    await preparar(null);
    const { p } = montar(Login);
    await p.enviar();
    expect(apis.usuariosApi.login).not.toHaveBeenCalled();
    expect(p.form.touched).toBe(true);
  });

  it('inicia sesión y vuelve a la URL pedida o al inicio', async () => {
    await preparar(null);
    apis.usuariosApi.login.mockReturnValue(login(3));
    const { p, fixture } = montar(Login, { volver: '/perfil' });
    p.form.setValue({ identificador: ' pepe ', password: 'Clave123!' });
    await p.enviar();
    expect(apis.usuariosApi.login).toHaveBeenCalledWith('pepe', 'Clave123!');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/perfil');
    fixture.componentRef.setInput('volver', undefined);
    await p.enviar();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('muestra el error si las credenciales fallan', async () => {
    await preparar(null);
    apis.usuariosApi.login.mockReturnValue(falla(401));
    const { p, fixture, el } = montar(Login);
    p.form.setValue({ identificador: 'pepe', password: 'mala' });
    await p.enviar();
    fixture.detectChanges();
    expect(p.error()).toBe('Usuario o contraseña incorrectos.');
    expect(el.textContent).toContain('Usuario o contraseña incorrectos.');
  });
});

describe('Registro', () => {
  const datos = {
    username: 'nuevo',
    nombreCompleto: 'Nuevo Usuario',
    email: 'nuevo@x.cl',
    password: 'Clave123!',
    confirmar: 'Clave123!',
    aceptaNormas: true,
  };

  it('valida y crea la cuenta', async () => {
    await preparar(null);
    apis.usuariosApi.crear.mockReturnValue(of({}));
    apis.usuariosApi.login.mockReturnValue(login(3));
    const { p } = montar(Registro);
    await p.enviar();
    expect(apis.usuariosApi.crear).not.toHaveBeenCalled();
    p.form.setValue({ ...datos, confirmar: 'Otra123!' });
    p.form.controls.confirmar.markAsDirty();
    expect(p.noCoinciden).toBe(true);
    p.form.setValue(datos);
    expect(p.noCoinciden).toBe(false);
    await p.enviar();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('no navega si el registro falla', async () => {
    await preparar(null);
    apis.usuariosApi.crear.mockReturnValue(falla(400));
    const { p } = montar(Registro);
    p.form.setValue(datos);
    await p.enviar();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

describe('Recuperar', () => {
  it('recorre los pasos correo, código y listo', async () => {
    await preparar(null);
    apis.usuariosApi.solicitarCodigo.mockReturnValue(of({ mensaje: 'ok', codigo: '123456', expiraEnMinutos: 15 }));
    apis.usuariosApi.restablecerClave.mockReturnValue(of({ mensaje: 'ok' }));
    const { p, fixture, el } = montar(Recuperar);
    await p.solicitarCodigo();
    expect(p.formCorreo.touched).toBe(true);
    p.formCorreo.setValue({ email: 'pepe@fogata.cl' });
    await p.solicitarCodigo();
    expect(p.paso()).toBe('codigo');
    expect(p.codigoSimulado()).toBe('123456');
    fixture.detectChanges();
    expect(el.textContent).toContain('123456');
    await p.cambiarClave();
    expect(p.formClave.touched).toBe(true);
    p.formClave.setValue({ codigo: '123456', password: 'Clave123!', confirmar: 'Otra123!' });
    p.formClave.controls.confirmar.markAsTouched();
    expect(p.noCoinciden).toBe(true);
    p.formClave.setValue({ codigo: '123456', password: 'Clave123!', confirmar: 'Clave123!' });
    await p.cambiarClave();
    expect(p.paso()).toBe('listo');
    fixture.detectChanges();
  });

  it('muestra los errores de cada paso y permite volver', async () => {
    await preparar(null);
    apis.usuariosApi.solicitarCodigo.mockReturnValue(falla(404));
    const { p } = montar(Recuperar);
    p.formCorreo.setValue({ email: 'nadie@x.cl' });
    await p.solicitarCodigo();
    expect(p.error()).toContain('No encontramos');
    apis.usuariosApi.solicitarCodigo.mockReturnValue(of({ mensaje: 'ok', codigo: '123456', expiraEnMinutos: 15 }));
    await p.solicitarCodigo();
    apis.usuariosApi.restablecerClave.mockReturnValue(falla(400));
    p.formClave.setValue({ codigo: '000000', password: 'Clave123!', confirmar: 'Clave123!' });
    await p.cambiarClave();
    expect(p.error()).toBe('El código no es válido o ya expiró.');
    p.volverAlCorreo();
    expect(p.paso()).toBe('correo');
    expect(p.codigoSimulado()).toBeNull();
  });
});

describe('Perfil', () => {
  it('carga los datos, los guarda y cambia la contraseña', async () => {
    await preparar(3);
    const { p, el } = montar(Perfil);
    expect(el.textContent).toContain('Pepe Pérez');
    expect(p.datos.getRawValue()).toEqual({ nombreCompleto: 'Pepe Pérez', email: 'pepe@fogata.cl' });
    expect(p.misTemas().map((t: { id: number }) => t.id)).toEqual([10]);
    expect(p.privilegios().length).toBe(5);

    p.datos.setValue({ nombreCompleto: '', email: '' });
    await p.guardarDatos();
    expect(apis.usuariosApi.actualizar).not.toHaveBeenCalled();
    p.datos.setValue({ nombreCompleto: 'Pepe Pérez', email: 'pepe@fogata.cl' });
    await p.guardarDatos();
    expect(apis.usuariosApi.actualizar).toHaveBeenCalledTimes(1);

    await p.cambiarClave();
    expect(apis.usuariosApi.actualizar).toHaveBeenCalledTimes(1);
    p.clave.setValue({ actual: 'Clave123!', nueva: 'Clave123!', confirmar: 'Otra123!' });
    p.clave.controls.nueva.markAsTouched();
    p.clave.controls.confirmar.markAsTouched();
    expect(p.noCoinciden).toBe(true);
    p.clave.setValue({ actual: 'Clave123!', nueva: 'Clave123!', confirmar: 'Clave123!' });
    expect(p.igualAActual).toBe(true);
    p.clave.setValue({ actual: 'Vieja123!', nueva: 'Nueva123!', confirmar: 'Nueva123!' });
    await p.cambiarClave();
    expect(apis.usuariosApi.actualizar).toHaveBeenCalledTimes(2);
    expect(p.clave.getRawValue().actual).toBe('');
  });

  it('no se rompe sin sesión', async () => {
    await preparar(null);
    const { p } = montar(Perfil);
    expect(p.misTemas()).toEqual([]);
    expect(p.privilegios()).toEqual([]);
    p.datos.setValue({ nombreCompleto: 'Pepe Pérez', email: 'pepe@fogata.cl' });
    await p.guardarDatos();
    expect(apis.usuariosApi.actualizar).not.toHaveBeenCalled();
  });
});

describe('Temas', () => {
  it('filtra, ordena y limpia', async () => {
    await preparar(3);
    const { p, fixture, el } = montar(Temas, { categoria: '1' });
    expect(p.temas().map((t: { id: number }) => t.id)).toEqual([12, 10]);
    expect(p.hayFiltros()).toBe(true);
    expect(el.textContent).toContain('Angular con signals');
    p.elegirCategoria(null);
    p.ordenar('encendidos');
    expect(p.temas().map((t: { id: number }) => t.id)).toEqual([10, 11, 12]);
    expect(p.totalEn(1)).toBe(2);
    p.filtros.controls.texto.setValue('zzz');
    fixture.detectChanges();
    expect(p.temas()).toEqual([]);
    p.limpiar();
    expect(p.hayFiltros()).toBe(false);
    fixture.detectChanges();
  });

  it('sin categoría en la URL no filtra', async () => {
    await preparar(null);
    const { p } = montar(Temas);
    expect(p.filtros.controls.categoriaId.value).toBeNull();
  });
});

describe('TemaForm', () => {
  it('crea un tema nuevo', async () => {
    await preparar(3);
    const { p } = montar(TemaForm);
    await p.ngOnInit();
    expect(p.editando()).toBe(false);
    await p.guardar();
    expect(apis.foroApi.crearTema).not.toHaveBeenCalled();
    p.form.setValue({ titulo: 'Un título nuevo', categoriaId: 1, contenido: 'Un contenido suficientemente largo' });
    await p.guardar();
    expect(router.navigate).toHaveBeenCalledWith(['/temas', 50]);
    p.cancelar();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('edita un tema propio', async () => {
    await preparar(3);
    const { p } = montar(TemaForm, { id: '10' });
    await p.ngOnInit();
    expect(p.editando()).toBe(true);
    expect(p.form.getRawValue().titulo).toBe('Angular con signals');
    await p.guardar();
    expect(apis.foroApi.editarTema).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/temas', 10]);
    p.cancelar();
    expect(router.navigate).toHaveBeenCalledWith(['/temas', '10']);
  });

  it('manda a sin-permiso si el tema es ajeno o no existe', async () => {
    await preparar(3);
    const { p } = montar(TemaForm, { id: '11' });
    await p.ngOnInit();
    expect(router.navigate).toHaveBeenCalledWith(['/sin-permiso']);
    expect(p.editando()).toBe(false);
  });
});

describe('TemaDetalle', () => {
  it('muestra el tema, sus comentarios y relacionados', async () => {
    await preparar(3);
    const { p, el } = montar(TemaDetalle, { id: '10' });
    expect(el.textContent).toContain('Angular con signals');
    expect(p.comentarios().length).toBe(2);
    expect(p.autor().nombreCompleto).toBe('Pepe Pérez');
    expect(p.relacionados().map((t: { id: number }) => t.id)).toEqual([12]);
  });

  it('muestra el mensaje cuando el tema no existe', async () => {
    await preparar(null);
    const { p, fixture } = montar(TemaDetalle, { id: '404' });
    expect(p.tema()).toBeUndefined();
    expect(p.comentarios()).toEqual([]);
    expect(p.autor()).toBeUndefined();
    expect(p.relacionados()).toEqual([]);
    await p.comentar();
    expect(apis.foroApi.comentar).not.toHaveBeenCalled();
    fixture.detectChanges();
  });

  it('comenta, edita y elimina comentarios', async () => {
    await preparar(3);
    const { p, fixture } = montar(TemaDetalle, { id: '10' });
    await p.comentar();
    expect(apis.foroApi.comentar).not.toHaveBeenCalled();
    p.nuevoComentario.setValue({ contenido: 'Un comentario nuevo' });
    await p.comentar();
    expect(apis.foroApi.comentar).toHaveBeenCalledWith(10, 'Un comentario nuevo');
    expect(p.nuevoComentario.getRawValue().contenido).toBe('');

    await p.guardarEdicion();
    expect(apis.foroApi.editarComentario).not.toHaveBeenCalled();
    p.empezarEdicion(p.comentarios()[0]);
    fixture.detectChanges();
    p.edicion.setValue({ contenido: '' });
    await p.guardarEdicion();
    expect(apis.foroApi.editarComentario).not.toHaveBeenCalled();
    p.edicion.setValue({ contenido: 'Texto editado' });
    await p.guardarEdicion();
    expect(apis.foroApi.editarComentario).toHaveBeenCalledWith(101, 'Texto editado');
    expect(p.editandoId()).toBeNull();

    await p.confirmarEliminacion();
    p.porEliminar.set({ tipo: 'COMENTARIO', id: 101 });
    fixture.detectChanges();
    await p.confirmarEliminacion();
    expect(apis.foroApi.eliminarComentario).toHaveBeenCalledWith(101);
    p.porEliminar.set({ tipo: 'TEMA', id: 10 });
    await p.confirmarEliminacion();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('reporta contenido ajeno', async () => {
    await preparar(3);
    const { p, fixture } = montar(TemaDetalle, { id: '10' });
    p.enviarReporte('sin acción');
    expect(apis.moderacionApi.reportar).not.toHaveBeenCalled();
    p.porReportar.set({ tipo: 'COMENTARIO', id: 100 });
    fixture.detectChanges();
    p.enviarReporte('Motivo del reporte');
    expect(apis.moderacionApi.reportar).toHaveBeenCalledWith('COMENTARIO', 100, 'Motivo del reporte');
    expect(p.porReportar()).toBeNull();
  });

  it('un moderador banea y quita baneos', async () => {
    await preparar(2);
    const { p, fixture } = montar(TemaDetalle, { id: '10' });
    expect(p.comentarios().length).toBe(3);
    p.enviarBaneo('nada');
    expect(apis.moderacionApi.sancionar).not.toHaveBeenCalled();
    p.porBanear.set({ tipo: 'TEMA', id: 10 });
    fixture.detectChanges();
    p.enviarBaneo('Motivo del baneo');
    expect(apis.moderacionApi.sancionar).toHaveBeenCalled();
    p.quitarBaneo('COMENTARIO', 102);
    expect(apis.moderacionApi.revocar).toHaveBeenCalledWith(501);
    fixture.detectChanges();
  });

  it('un moderador ve un tema baneado', async () => {
    await preparar(2);
    const { el } = montar(TemaDetalle, { id: '13' });
    expect(el.textContent).toContain('Tema baneado');
  });
});

describe('Moderacion', () => {
  it('banea desde un reporte, quita baneos y descarta', async () => {
    await preparar(2);
    const { p, fixture, el } = montar(Moderacion);
    expect(el.textContent).toContain('Angular con signals');
    for (const pestana of ['temas', 'comentarios', 'baneados', 'reportes']) {
      p.pestana.set(pestana);
      fixture.detectChanges();
    }
    p.confirmarBaneo('sin baneo pendiente');
    expect(apis.moderacionApi.sancionar).not.toHaveBeenCalled();
    p.banear('TEMA', 10, 'Fuera de tema total');
    expect(p.porBanear()).toEqual({ tipo: 'TEMA', id: 10, motivoInicial: 'Fuera de tema total' });
    fixture.detectChanges();
    p.confirmarBaneo('Fuera de tema total');
    expect(apis.moderacionApi.sancionar).toHaveBeenCalled();
    expect(p.porBanear()).toBeNull();
    p.banear('COMENTARIO', 100);
    expect(p.porBanear().motivoInicial).toBe('');
    p.quitarBaneo('TEMA', 13);
    expect(apis.moderacionApi.revocar).toHaveBeenCalledWith(500);
    p.descartar(200);
    expect(apis.moderacionApi.cambiarEstadoReporte).toHaveBeenCalledWith(200, 'DESCARTADO');
  });
});

describe('Admin', () => {
  const evento = (target: object) => ({ target }) as unknown as Event;

  it('muestra usuarios y cambia rol y estado', async () => {
    await preparar(1);
    const { p, fixture, el } = montar(Admin);
    expect(el.textContent).toContain('pepe');
    expect(p.totalPorRol('USUARIO')).toBe(2);
    const select = { value: 'MODERADOR' };
    await p.cambiarRol(3, evento(select));
    expect(apis.usuariosApi.actualizar).toHaveBeenCalledWith(3, expect.objectContaining({ rolId: 2 }));
    const propio = { value: 'USUARIO' };
    await p.cambiarRol(1, evento(propio));
    expect(propio.value).toBe('ADMIN');
    const fantasma = { value: 'USUARIO' };
    await p.cambiarRol(77, evento(fantasma));
    expect(fantasma.value).toBe('USUARIO');
    const check = { checked: false };
    await p.cambiarEstado(3, evento(check));
    expect(check.checked).toBe(false);
    const checkPropio = { checked: false };
    await p.cambiarEstado(1, evento(checkPropio));
    expect(checkPropio.checked).toBe(true);
    p.pestana.set('categorias');
    fixture.detectChanges();
    expect(el.textContent).toContain('Tecnología');
  });

  it('crea, edita y elimina categorías', async () => {
    await preparar(1);
    const { p, fixture } = montar(Admin);
    p.pestana.set('categorias');
    fixture.detectChanges();
    await p.guardarCategoria();
    expect(apis.foroApi.crearCategoria).not.toHaveBeenCalled();
    p.form.setValue({ nombre: 'Deportes', descripcion: 'Todo sobre deportes', icono: 'bi-trophy' });
    await p.guardarCategoria();
    expect(apis.foroApi.crearCategoria).toHaveBeenCalled();

    const cat = foro.categorias().find((c) => c.id === 3)!;
    p.editar(cat);
    expect(p.editandoId()).toBe(3);
    expect(p.form.getRawValue().nombre).toBe('Vacía');
    await p.guardarCategoria();
    expect(apis.foroApi.editarCategoria).toHaveBeenCalledWith(3, expect.anything());
    expect(p.editandoId()).toBeNull();

    p.editar(cat);
    p.porEliminar.set(cat);
    fixture.detectChanges();
    await p.confirmarEliminacion();
    expect(apis.foroApi.eliminarCategoria).toHaveBeenCalledWith(3);
    expect(p.editandoId()).toBeNull();
    expect(p.porEliminar()).toBeNull();

    p.porEliminar.set(foro.categorias().find((c) => c.id === 1));
    await p.confirmarEliminacion();
    expect(apis.foroApi.eliminarCategoria).toHaveBeenCalledTimes(1);
    await p.confirmarEliminacion();
    p.cancelarEdicion();
    expect(p.form.getRawValue().icono).toBe('bi-chat-square-text');
  });

  it('una categoría con nombre repetido no se guarda', async () => {
    await preparar(1, (a) => a.foroApi.crearCategoria.mockReturnValue(falla(500)));
    const { p } = montar(Admin);
    p.form.setValue({ nombre: 'Otra cosa', descripcion: 'Descripción suficiente', icono: 'bi-book' });
    await p.guardarCategoria();
    expect(p.form.getRawValue().nombre).toBe('Otra cosa');
  });
});
