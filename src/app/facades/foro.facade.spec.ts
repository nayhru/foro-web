import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Apis, crearApis, falla, proveerApis, sesionComo, USUARIOS_API } from '../../testing/fixtures';
import { NotificacionService } from '../services/notificacion.service';
import { SesionService } from '../services/sesion.service';
import { ForoFacade } from './foro.facade';

describe('ForoFacade', () => {
  let apis: Apis;
  let foro: ForoFacade;

  async function crear(idUsuario: number | null, ajustar?: (a: Apis) => void): Promise<ForoFacade> {
    sesionComo(idUsuario);
    apis = crearApis();
    ajustar?.(apis);
    TestBed.configureTestingModule({ providers: proveerApis(apis) });
    foro = TestBed.inject(ForoFacade);
    await foro.listo();
    return foro;
  }

  const ultimoToast = () => TestBed.inject(NotificacionService).notificaciones().at(-1);

  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout'] }));
  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  describe('carga inicial', () => {
    it('una visita solo carga contenido público', async () => {
      await crear(null);
      expect(foro.cargado()).toBe(true);
      expect(foro.cargando()).toBe(false);
      expect(apis.moderacionApi.reportes).not.toHaveBeenCalled();
      expect(apis.usuariosApi.listar).not.toHaveBeenCalled();
      expect(foro.categorias().map((c) => c.nombre)).toEqual(['Música', 'Tecnología', 'Vacía']);
      expect(foro.temasPublicos().map((t) => t.id)).toEqual([12, 11, 10]);
      expect(foro.temasBaneados().map((t) => t.id)).toEqual([13]);
      expect(foro.comentariosPublicos().map((c) => c.id).sort()).toEqual([100, 101]);
      expect(foro.comentariosBaneados().map((c) => c.id)).toEqual([102]);
      expect(foro.masEncendidos().map((t) => t.id)).toEqual([10, 11, 12]);
      expect(foro.usuarios()).toEqual([]);
      expect(foro.estadisticas()).toEqual({ usuarios: 0, temas: 3, comentarios: 2, reportes: 0 });
    });

    it('arma la vista del tema con categoría, nivel y totales', async () => {
      await crear(null);
      const t10 = foro.temaPorId(10)!;
      expect(t10.categoria).toBe('Tecnología');
      expect(t10.categoriaIcono).toBe('bi-cpu');
      expect(t10.totalComentarios).toBe(2);
      expect(t10.totalLena).toBe(2);
      expect(t10.autor).toBe('pepe');
      expect(foro.temaPorId(13)).toBeUndefined();
      expect(foro.temaPorId(404)).toBeUndefined();
    });

    it('si un microservicio falla, esa parte queda vacía', async () => {
      await crear(1, (a) => {
        a.foroApi.temas.mockReturnValue(falla(500));
        a.usuariosApi.listar.mockReturnValue(falla(0));
      });
      expect(foro.temasPublicos()).toEqual([]);
      expect(foro.usuarios()).toEqual([]);
      expect(foro.categorias().length).toBe(3);
    });

    it('un administrador carga usuarios, roles y reportes', async () => {
      await crear(1);
      expect(foro.usuarios().map((u) => u.username)).toEqual(['admin', 'luz', 'mod', 'pepe']);
      expect(foro.reportesPendientes().map((r) => r.id)).toEqual([201, 200, 202, 203]);
      const [r201, , r202, r203] = foro.reportesPendientes();
      expect(r201.resumen).toBe('Angular con signals');
      expect(r202.resumen).toBe('Gracias por compartir');
      expect(r202.temaId).toBe(10);
      expect(r203.resumen).toBe('(contenido eliminado)');
      expect(r203.temaId).toBe(0);
      expect(foro.estadisticas().usuarios).toBe(4);
      // con la lista de usuarios el autor muestra el nombre completo
      expect(foro.temaPorId(10)!.autor).toBe('Pepe Pérez');
    });
  });

  describe('consultas', () => {
    it('revisa permisos según el rol y la autoría', async () => {
      await crear(3);
      expect(foro.puede('PUBLICAR')).toBe(true);
      expect(foro.puede('MODERAR')).toBe(false);
      expect(foro.esPropio(3)).toBe(true);
      expect(foro.puedeGestionar(3)).toBe(true);
      expect(foro.puedeGestionar(2)).toBe(false);
      expect(foro.puedeReportar(2)).toBe(true);
      expect(foro.puedeReportar(3)).toBe(false);
    });

    it('filtra temas por texto, categoría, autor y orden', async () => {
      await crear(null);
      const base = { texto: '', categoriaId: null, autorId: null };
      expect(foro.filtrarTemas({ ...base, texto: 'ANGULAR' }).map((t) => t.id)).toEqual([10]);
      expect(foro.filtrarTemas({ ...base, texto: 'cómo' }).map((t) => t.id)).toEqual([10]);
      expect(foro.filtrarTemas({ ...base, categoriaId: 1 }).map((t) => t.id)).toEqual([12, 10]);
      expect(foro.filtrarTemas({ ...base, autorId: 2 }).map((t) => t.id)).toEqual([11]);
      expect(foro.filtrarTemas({ ...base, orden: 'encendidos' }).map((t) => t.id)).toEqual([10, 11, 12]);
    });

    it('sabe si la persona echó leña y cuánta recibió', async () => {
      await crear(1);
      expect(foro.echeLena(foro.temaPorId(10)!)).toBe(true);
      expect(foro.echeLena(foro.temaPorId(11)!)).toBe(false);
      expect(foro.echeLena({ ...foro.temaPorId(11)!, lena: undefined as unknown as number[] })).toBe(false);
      expect(foro.lenaRecibida(3)).toBe(2);
      expect(foro.temasDe(3).map((t) => t.id)).toEqual([10]);
      expect(foro.totalComentariosDe(2)).toBe(2);
      expect(foro.temasEnCategoria(1)).toBe(2);
    });

    it('sin sesión nadie echó leña', async () => {
      await crear(null);
      expect(foro.echeLena(foro.temaPorId(10)!)).toBe(false);
    });

    it('un moderador ve temas y comentarios baneados', async () => {
      await crear(2);
      expect(foro.temaPorId(13)?.baneado).toBe(true);
      expect(foro.comentariosDeTema(10).map((c) => c.id)).toEqual([101, 100, 102]);
    });

    it('una persona común no ve comentarios baneados', async () => {
      await crear(3);
      expect(foro.comentariosDeTema(10).map((c) => c.id)).toEqual([101, 100]);
    });

    it('resuelve el autor de un tema con o sin datos completos', async () => {
      await crear(3);
      const propio = foro.autorDeTema(foro.temaPorId(10)!);
      expect(propio.nombreCompleto).toBe('Pepe Pérez');
      expect(propio.rol).toBe('USUARIO');
      const ajeno = foro.autorDeTema(foro.temaPorId(12)!);
      expect(ajeno).toEqual({ id: 99, username: 'externo', nombreCompleto: 'externo' });
      expect(foro.autores().map((a) => a.id)).toEqual([99, 2, 3]);
    });

    it('valida unicidad de username, correo y categoría', async () => {
      await crear(1);
      expect(foro.existeUsername(' PEPE ')).toBe(true);
      expect(foro.existeUsername('pepe', 3)).toBe(false);
      expect(foro.existeEmail('Mod@Fogata.cl')).toBe(true);
      expect(foro.existeEmail('nadie@x.cl')).toBe(false);
      expect(foro.existeCategoria('tecnologia')).toBe(true);
      expect(foro.existeCategoria('Tecnología', 1)).toBe(false);
    });
  });

  describe('autenticación', () => {
    const login = (id: number, rol = 'USUARIO') =>
      of({ token: 'jwt', tipo: 'Bearer', expiraEnMinutos: 60, usuarioId: id, nombreUsuario: 'x', rol });

    it('inicia sesión y saluda por el nombre', async () => {
      await crear(null);
      apis.usuariosApi.login.mockReturnValue(login(3));
      const r = await foro.iniciarSesion('pepe', 'Clave123!');
      expect(r.ok).toBe(true);
      expect(r.mensaje).toBe('¡Hola de nuevo, Pepe!');
      expect(foro.usuarioActual()?.email).toBe('pepe@fogata.cl');
      expect(TestBed.inject(SesionService).token()).toBe('jwt');
    });

    it('rechaza una cuenta desactivada', async () => {
      await crear(null);
      apis.usuariosApi.login.mockReturnValue(login(4));
      const r = await foro.iniciarSesion('luz', 'Clave123!');
      expect(r.ok).toBe(false);
      expect(r.mensaje).toContain('desactivada');
      expect(foro.estaAutenticado()).toBe(false);
    });

    it('avisa cuando las credenciales no son válidas o el servidor falla', async () => {
      await crear(null);
      apis.usuariosApi.login.mockReturnValue(falla(401));
      expect((await foro.iniciarSesion('x', 'y')).mensaje).toBe('Usuario o contraseña incorrectos.');
      apis.usuariosApi.login.mockReturnValue(falla(500));
      expect((await foro.iniciarSesion('x', 'y')).mensaje).toBe('No se pudo iniciar sesión.');
    });

    it('cierra la sesión y limpia los datos privados', async () => {
      await crear(1);
      foro.cerrarSesion();
      expect(foro.estaAutenticado()).toBe(false);
      expect(foro.usuarios()).toEqual([]);
      expect(foro.reportesPendientes()).toEqual([]);
      expect(ultimoToast()?.mensaje).toContain('Cerraste tu sesión');
    });

    it('registra una cuenta e inicia sesión', async () => {
      await crear(null);
      apis.usuariosApi.crear.mockReturnValue(of(USUARIOS_API[2]));
      apis.usuariosApi.login.mockReturnValue(login(3));
      const r = await foro.registrar({ username: ' pepe ', email: ' PEPE@x.cl ', nombreCompleto: ' Pepe ', password: 'Clave123!' });
      expect(r.ok).toBe(true);
      expect(r.mensaje).toContain('Tu cuenta quedó creada');
      expect(apis.usuariosApi.crear).toHaveBeenCalledWith({
        nombreUsuario: 'pepe',
        correo: 'pepe@x.cl',
        nombreCompleto: 'Pepe',
        clave: 'Clave123!',
      });
    });

    it('informa si el registro o el login posterior fallan', async () => {
      await crear(null);
      apis.usuariosApi.crear.mockReturnValue(falla(400, { mensaje: 'El usuario ya existe' }));
      expect((await foro.registrar({ username: 'a', email: 'b', nombreCompleto: 'c', password: 'd' })).mensaje).toBe(
        'El usuario ya existe',
      );
      apis.usuariosApi.crear.mockReturnValue(of(USUARIOS_API[2]));
      apis.usuariosApi.login.mockReturnValue(falla(401));
      expect((await foro.registrar({ username: 'a', email: 'b', nombreCompleto: 'c', password: 'd' })).ok).toBe(false);
    });

    it('solicita el código de recuperación', async () => {
      await crear(null);
      apis.usuariosApi.solicitarCodigo.mockReturnValue(of({ mensaje: 'Código enviado', codigo: '123456', expiraEnMinutos: 15 }));
      expect(await foro.solicitarCodigoRecuperacion(' A@B.cl ')).toEqual({ ok: true, mensaje: 'Código enviado', dato: '123456' });
      expect(apis.usuariosApi.solicitarCodigo).toHaveBeenCalledWith('a@b.cl');
      apis.usuariosApi.solicitarCodigo.mockReturnValue(falla(404));
      expect((await foro.solicitarCodigoRecuperacion('x')).mensaje).toContain('No encontramos');
      apis.usuariosApi.solicitarCodigo.mockReturnValue(falla(500));
      expect((await foro.solicitarCodigoRecuperacion('x')).mensaje).toBe('No se pudo generar el código.');
    });

    it('restablece la contraseña con el código', async () => {
      await crear(null);
      apis.usuariosApi.restablecerClave.mockReturnValue(of({ mensaje: 'ok' }));
      expect((await foro.restablecerPassword('A@b.cl', ' 123456 ', 'Nueva123!')).ok).toBe(true);
      expect(apis.usuariosApi.restablecerClave).toHaveBeenCalledWith('a@b.cl', '123456', 'Nueva123!');
      apis.usuariosApi.restablecerClave.mockReturnValue(falla(400));
      expect((await foro.restablecerPassword('a', 'b', 'c')).mensaje).toBe('El código no es válido o ya expiró.');
    });
  });

  describe('perfil', () => {
    it('actualiza los datos propios', async () => {
      await crear(3);
      apis.usuariosApi.actualizar.mockReturnValue(of({ ...USUARIOS_API[2], nombreCompleto: 'José Pérez' }));
      expect((await foro.actualizarPerfil({ nombreCompleto: ' José Pérez ', email: 'PEPE@fogata.cl' })).ok).toBe(true);
      expect(apis.usuariosApi.actualizar).toHaveBeenCalledWith(3, { nombreCompleto: 'José Pérez', correo: 'pepe@fogata.cl' });
      expect(foro.usuarioActual()?.nombreCompleto).toBe('José Pérez');
      apis.usuariosApi.actualizar.mockReturnValue(falla(500));
      expect((await foro.actualizarPerfil({ nombreCompleto: 'a', email: 'b' })).mensaje).toBe('No se pudieron guardar tus datos.');
    });

    it('cambia la contraseña enviando la actual', async () => {
      await crear(3);
      expect((await foro.cambiarPassword('Vieja123!', 'Nueva123!')).ok).toBe(true);
      expect(apis.usuariosApi.actualizar).toHaveBeenCalledWith(3, {
        nombreCompleto: 'Pepe Pérez',
        correo: 'pepe@fogata.cl',
        clave: 'Nueva123!',
        claveActual: 'Vieja123!',
      });
      apis.usuariosApi.actualizar.mockReturnValue(falla(400));
      expect((await foro.cambiarPassword('a', 'b')).mensaje).toBe('La contraseña actual no es correcta.');
    });

    it('sin sesión no deja editar el perfil', async () => {
      await crear(null);
      expect((await foro.actualizarPerfil({ nombreCompleto: 'a', email: 'b' })).ok).toBe(false);
      expect((await foro.cambiarPassword('a', 'b')).mensaje).toBe('No tienes permiso para realizar esta acción.');
    });
  });

  describe('temas', () => {
    const datos = { titulo: ' Nuevo ', contenido: ' Contenido ', categoriaId: 1 };

    it('crea un tema y recarga', async () => {
      await crear(3);
      const r = await foro.crearTema(datos);
      expect(r.ok).toBe(true);
      expect(r.dato?.id).toBe(50);
      expect(apis.foroApi.crearTema).toHaveBeenCalledWith({ titulo: 'Nuevo', contenido: 'Contenido', categoriaId: 1 });
      expect(apis.foroApi.temas).toHaveBeenCalledTimes(2);
    });

    it('informa errores al crear y exige sesión', async () => {
      await crear(3);
      apis.foroApi.crearTema.mockReturnValue(falla(400, { detalles: { titulo: 'Muy corto' } }));
      expect((await foro.crearTema(datos)).mensaje).toBe('Muy corto');
      TestBed.resetTestingModule();
      await crear(null);
      expect((await foro.crearTema(datos)).ok).toBe(false);
    });

    it('edita y elimina solo lo que puede gestionar', async () => {
      await crear(3);
      expect((await foro.editarTema(10, datos)).ok).toBe(true);
      expect((await foro.editarTema(11, datos)).mensaje).toBe('No tienes permiso para realizar esta acción.');
      expect((await foro.editarTema(404, datos)).mensaje).toBe('El tema no existe.');
      expect((await foro.eliminarTema(10)).ok).toBe(true);
      expect((await foro.eliminarTema(11)).ok).toBe(false);
      expect((await foro.eliminarTema(404)).mensaje).toBe('El tema no existe.');
      apis.foroApi.eliminarTema.mockReturnValue(falla(500));
      expect((await foro.eliminarTema(10)).mensaje).toBe('No se pudo eliminar el tema.');
    });

    it('echa y quita leña actualizando el tema', async () => {
      await crear(3);
      const r = await foro.echarLena(10);
      expect(r.mensaje).toBe('¡Le echaste leña al tema!');
      expect(foro.temaPorId(10)!.totalLena).toBe(3);
      const r2 = await foro.echarLena(10);
      expect(r2.mensaje).toBe('Quitaste tu leña de este tema.');
      expect(apis.foroApi.quitarLena).toHaveBeenCalledWith(10);
      expect(foro.temaPorId(10)!.totalLena).toBe(0);
    });

    it('no echa leña en temas baneados, inexistentes, sin sesión o con error', async () => {
      await crear(3);
      expect((await foro.echarLena(13)).mensaje).toBe('Este tema ya no está disponible.');
      expect((await foro.echarLena(404)).ok).toBe(false);
      apis.foroApi.echarLena.mockReturnValue(falla(500));
      expect((await foro.echarLena(12)).mensaje).toBe('No se pudo registrar tu leña.');
      TestBed.resetTestingModule();
      await crear(null);
      expect((await foro.echarLena(10)).ok).toBe(false);
    });
  });

  describe('comentarios', () => {
    it('comenta en temas visibles', async () => {
      await crear(3);
      const r = await foro.comentar(10, ' Hola ');
      expect(r.ok).toBe(true);
      expect(apis.foroApi.comentar).toHaveBeenCalledWith(10, 'Hola');
      expect((await foro.comentar(13, 'x')).mensaje).toBe('No puedes comentar en este tema.');
    });

    it('sin sesión no se puede comentar', async () => {
      await crear(null);
      expect((await foro.comentar(10, 'x')).ok).toBe(false);
    });

    it('edita y elimina comentarios propios', async () => {
      await crear(3);
      expect((await foro.editarComentario(101, ' Nuevo ')).ok).toBe(true);
      expect(apis.foroApi.editarComentario).toHaveBeenCalledWith(101, 'Nuevo');
      expect((await foro.editarComentario(100, 'x')).ok).toBe(false);
      expect((await foro.editarComentario(999, 'x')).mensaje).toBe('El comentario no existe.');
      expect((await foro.eliminarComentario(101)).ok).toBe(true);
      expect((await foro.eliminarComentario(100)).ok).toBe(false);
      expect((await foro.eliminarComentario(999)).mensaje).toBe('El comentario no existe.');
    });
  });

  describe('reportes y moderación', () => {
    it('una persona reporta contenido ajeno sin recargar reportes', async () => {
      await crear(3);
      expect((await foro.reportar('TEMA', 11, ' Motivo del reporte ')).ok).toBe(true);
      expect(apis.moderacionApi.reportar).toHaveBeenCalledWith('TEMA', 11, 'Motivo del reporte');
      expect(apis.foroApi.temas).toHaveBeenCalledTimes(1);
      expect((await foro.reportar('TEMA', 10, 'propio')).ok).toBe(false);
      expect((await foro.reportar('COMENTARIO', 999, 'no existe')).ok).toBe(false);
      apis.moderacionApi.reportar.mockReturnValue(falla(500));
      expect((await foro.reportar('COMENTARIO', 100, 'motivo')).mensaje).toBe('No se pudo enviar el reporte.');
    });

    it('un moderador que reporta recarga los datos', async () => {
      await crear(2);
      await foro.reportar('TEMA', 10, 'Motivo del reporte');
      expect(apis.moderacionApi.reportes).toHaveBeenCalledTimes(2);
    });

    it('banea contenido y cierra los reportes pendientes', async () => {
      await crear(2);
      const r = await foro.banear('TEMA', 10, ' Spam ');
      expect(r.mensaje).toBe('El tema quedó baneado.');
      expect(apis.moderacionApi.sancionar).toHaveBeenCalledWith({
        tipoContenido: 'TEMA',
        idContenido: 10,
        tipoSancion: 'OCULTAR',
        motivo: 'Spam',
        reporteId: 200,
      });
      expect(apis.moderacionApi.cambiarEstadoReporte).toHaveBeenCalledWith(201, 'RESUELTO');
      const r2 = await foro.banear('COMENTARIO', 100, 'Spam');
      expect(r2.mensaje).toBe('El comentario quedó baneado.');
      expect((await foro.banear('TEMA', 404, 'x')).mensaje).toBe('El contenido ya no existe.');
      apis.moderacionApi.sancionar.mockReturnValue(falla(500));
      expect((await foro.banear('TEMA', 11, 'x')).mensaje).toBe('No se pudo banear el contenido.');
    });

    it('quita baneos y descarta reportes', async () => {
      await crear(2);
      expect((await foro.quitarBaneo('TEMA', 13)).ok).toBe(true);
      expect(apis.moderacionApi.revocar).toHaveBeenCalledWith(500);
      expect((await foro.quitarBaneo('TEMA', 10)).mensaje).toBe('Ese contenido no está baneado.');
      expect((await foro.descartarReporte(200)).ok).toBe(true);
      expect(apis.moderacionApi.cambiarEstadoReporte).toHaveBeenCalledWith(200, 'DESCARTADO');
    });

    it('sin privilegio MODERAR no se puede moderar', async () => {
      await crear(3);
      expect((await foro.banear('TEMA', 11, 'x')).ok).toBe(false);
      expect((await foro.quitarBaneo('TEMA', 13)).ok).toBe(false);
      expect((await foro.descartarReporte(200)).ok).toBe(false);
    });
  });

  describe('administración', () => {
    it('cambia roles validando los casos límite', async () => {
      await crear(1);
      const r = await foro.cambiarRol(3, 'MODERADOR');
      expect(r.mensaje).toBe('pepe ahora tiene el rol Moderador.');
      expect(apis.usuariosApi.actualizar).toHaveBeenCalledWith(3, { correo: 'pepe@fogata.cl', nombreCompleto: 'Pepe Pérez', rolId: 2 });
      expect((await foro.cambiarRol(1, 'USUARIO')).mensaje).toBe('No puedes cambiar tu propio rol.');
      expect((await foro.cambiarRol(77, 'USUARIO')).mensaje).toBe('El usuario no existe.');
      apis.usuariosApi.roles.mockReturnValue(of([]));
      await foro.recargar();
      expect((await foro.cambiarRol(3, 'USUARIO')).mensaje).toBe('No se encontró el rol seleccionado.');
    });

    it('activa y desactiva cuentas', async () => {
      await crear(1);
      expect((await foro.cambiarEstado(3, false)).mensaje).toBe('La cuenta de pepe quedó desactivada.');
      expect((await foro.cambiarEstado(4, true)).mensaje).toBe('La cuenta de luz quedó activa.');
      expect((await foro.cambiarEstado(1, false)).mensaje).toBe('No puedes desactivar tu propia cuenta.');
      expect((await foro.cambiarEstado(77, true)).mensaje).toBe('El usuario no existe.');
    });

    it('gestiona categorías', async () => {
      await crear(1);
      const datos = { nombre: ' Nueva ', descripcion: ' Descripción nueva ', icono: 'bi-book' };
      const r = await foro.crearCategoria(datos);
      expect(r.mensaje).toBe('Se creó la categoría Nueva.');
      expect(r.dato?.id).toBe(9);
      expect(apis.foroApi.crearCategoria).toHaveBeenCalledWith({ nombre: 'Nueva', descripcion: 'Descripción nueva', icono: 'bi-book' });
      expect((await foro.crearCategoria({ ...datos, nombre: 'música' })).mensaje).toBe('Ya existe una categoría con ese nombre.');
      expect((await foro.editarCategoria(1, { ...datos, nombre: 'Tecnología' })).ok).toBe(true);
      expect((await foro.editarCategoria(1, { ...datos, nombre: 'Música' })).ok).toBe(false);
      expect((await foro.eliminarCategoria(1)).mensaje).toContain('tiene 2 tema(s)');
      expect((await foro.eliminarCategoria(3)).ok).toBe(true);
    });

    it('sin privilegio ADMINISTRAR no se puede administrar', async () => {
      await crear(2);
      const datos = { nombre: 'X', descripcion: 'Y', icono: 'bi-book' };
      expect((await foro.cambiarRol(3, 'ADMIN')).ok).toBe(false);
      expect((await foro.cambiarEstado(3, false)).ok).toBe(false);
      expect((await foro.crearCategoria(datos)).ok).toBe(false);
      expect((await foro.editarCategoria(1, datos)).ok).toBe(false);
      expect((await foro.eliminarCategoria(3)).ok).toBe(false);
    });
  });
});
