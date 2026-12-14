import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, firstValueFrom, forkJoin, of } from 'rxjs';
import { ContenidoBaneadoApi, RolApi } from '../api/api.models';
import { ForoApi } from '../api/foro.api';
import {
  aCategoria,
  aComentario,
  aReporte,
  aTema,
  aUsuario,
  claveContenido,
  mapaBaneados,
  mensajeDeError,
} from '../api/mapeos';
import { ModeracionApi } from '../api/moderacion.api';
import { UsuariosApi } from '../api/usuarios.api';
import {
  Autor,
  Categoria,
  Comentario,
  ComentarioVista,
  NOMBRE_ROL,
  nivelDeFuego,
  Privilegio,
  Reporte,
  ReporteVista,
  Resultado,
  Rol,
  Tema,
  TemaVista,
  TipoContenido,
  Usuario,
} from '../models';
import { NotificacionService } from '../services/notificacion.service';
import { SesionService } from '../services/sesion.service';

export type OrdenTemas = 'recientes' | 'encendidos';

export interface FiltroTemas {
  texto: string;
  categoriaId: number | null;
  autorId: number | null;
  orden?: OrdenTemas;
}

export interface DatosRegistro {
  username: string;
  email: string;
  nombreCompleto: string;
  password: string;
}

export interface DatosTema {
  titulo: string;
  contenido: string;
  categoriaId: number;
}

export interface DatosCategoria {
  nombre: string;
  descripcion: string;
  icono: string;
}

// Patrón Facade: las páginas solo hablan con esta clase y no con cada microservicio por separado.
// Aquí se revisan los privilegios del rol, se llama a las APIs (usuarios, foro y moderación)
// y se guarda el resultado en signals para que las vistas se actualicen solas.
@Injectable({ providedIn: 'root' })
export class ForoFacade {
  private readonly usuariosApi = inject(UsuariosApi);
  private readonly foroApi = inject(ForoApi);
  private readonly moderacionApi = inject(ModeracionApi);
  private readonly sesion = inject(SesionService);
  private readonly notificaciones = inject(NotificacionService);

  private readonly listaUsuarios = signal<Usuario[]>([]);
  private readonly listaRoles = signal<RolApi[]>([]);
  private readonly listaCategorias = signal<Categoria[]>([]);
  private readonly listaTemas = signal<Tema[]>([]);
  private readonly listaComentarios = signal<Comentario[]>([]);
  private readonly listaReportes = signal<Reporte[]>([]);
  private baneados = new Map<string, ContenidoBaneadoApi>();

  readonly cargando = signal(false);
  readonly cargado = signal(false);

  private readonly vistasComentarios = computed<ComentarioVista[]>(() =>
    this.listaComentarios().map((c) => ({
      ...c,
      autor: this.nombreDe(c.autorId, c.autorUsername),
      temaTitulo: this.listaTemas().find((t) => t.id === c.temaId)?.titulo ?? '',
    })),
  );

  // ---- Sesión ----
  readonly usuarioActual = this.sesion.usuarioActual;
  readonly estaAutenticado = this.sesion.estaAutenticado;
  readonly rol = this.sesion.rol;

  // ---- Datos para las vistas ----
  readonly usuarios = computed(() =>
    [...this.listaUsuarios()].sort((a, b) => a.username.localeCompare(b.username)),
  );

  readonly categorias = computed(() =>
    [...this.listaCategorias()].sort((a, b) => a.nombre.localeCompare(b.nombre)),
  );

  readonly todosLosTemas = computed<TemaVista[]>(() =>
    this.listaTemas()
      .map((t) => this.aVistaTema(t))
      .sort((a, b) => b.fechaCreacion.localeCompare(a.fechaCreacion)),
  );

  readonly temasPublicos = computed(() => this.todosLosTemas().filter((t) => !t.baneado));
  readonly temasBaneados = computed(() => this.todosLosTemas().filter((t) => t.baneado));

  readonly comentariosPublicos = computed(() =>
    this.vistasComentarios().filter((c) => !c.baneado && this.temaVisible(c.temaId)),
  );
  readonly comentariosBaneados = computed(() => this.vistasComentarios().filter((c) => c.baneado));

  readonly masEncendidos = computed(() =>
    [...this.temasPublicos()].sort(this.porLena).slice(0, 3),
  );

  // Autores con temas visibles (sale de los temas, así no hace falta ser administrador)
  readonly autores = computed<Autor[]>(() => {
    const vistos = new Map<number, Autor>();
    for (const t of this.temasPublicos()) {
      if (!vistos.has(t.autorId)) vistos.set(t.autorId, this.autorPorId(t.autorId, t.autorUsername));
    }
    return [...vistos.values()].sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto));
  });

  readonly reportesPendientes = computed<ReporteVista[]>(() =>
    this.listaReportes()
      .filter((r) => r.estado === 'PENDIENTE')
      .map((r) => {
        const tema = r.tipo === 'TEMA' ? this.listaTemas().find((t) => t.id === r.contenidoId) : undefined;
        const comentario =
          r.tipo === 'COMENTARIO'
            ? this.listaComentarios().find((c) => c.id === r.contenidoId)
            : undefined;
        return {
          ...r,
          resumen: tema?.titulo ?? comentario?.contenido ?? '(contenido eliminado)',
          temaId: tema?.id ?? comentario?.temaId ?? 0,
        };
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha)),
  );

  readonly estadisticas = computed(() => ({
    usuarios: this.listaUsuarios().length,
    temas: this.temasPublicos().length,
    comentarios: this.comentariosPublicos().length,
    reportes: this.reportesPendientes().length,
  }));

  private readonly primeraCarga: Promise<void>;

  constructor() {
    this.primeraCarga = this.recargar();
  }

  // Se resuelve cuando terminó la primera carga desde los microservicios
  listo(): Promise<void> {
    return this.primeraCarga;
  }

  // ---- Carga desde los microservicios ----
  // Trae todo lo que la persona puede ver según su rol. Si un microservicio no responde,
  // esa parte queda vacía y el resto de la app sigue funcionando.
  async recargar(): Promise<void> {
    this.cargando.set(true);
    const vacio = <T>(obs: Observable<T[]>): Observable<T[]> => obs.pipe(catchError(() => of([] as T[])));
    const moderador = this.puede('MODERAR');
    const admin = this.puede('ADMINISTRAR');

    const datos = await firstValueFrom(
      forkJoin({
        categorias: vacio(this.foroApi.categorias()),
        temas: vacio(this.foroApi.temas()),
        comentarios: vacio(this.foroApi.comentarios()),
        baneados: vacio(this.moderacionApi.baneados()),
        reportes: moderador ? vacio(this.moderacionApi.reportes()) : of([]),
        usuarios: admin ? vacio(this.usuariosApi.listar()) : of([]),
        roles: admin ? vacio(this.usuariosApi.roles()) : of([]),
      }),
    );

    this.baneados = mapaBaneados(datos.baneados);
    this.listaCategorias.set(datos.categorias.map(aCategoria));
    this.listaTemas.set(datos.temas.map((t) => aTema(t, this.baneados)));
    this.listaComentarios.set(datos.comentarios.map((c) => aComentario(c, this.baneados)));
    this.listaReportes.set(datos.reportes.map(aReporte));
    this.listaUsuarios.set(datos.usuarios.map(aUsuario));
    this.listaRoles.set(datos.roles);
    this.cargando.set(false);
    this.cargado.set(true);
  }

  // ---- Permisos ----
  puede(privilegio: Privilegio): boolean {
    return this.sesion.tienePrivilegio(privilegio);
  }

  esPropio(autorId: number): boolean {
    return this.usuarioActual()?.id === autorId;
  }

  puedeGestionar(autorId: number): boolean {
    return this.esPropio(autorId) || this.puede('EDITAR_CUALQUIER_CONTENIDO');
  }

  puedeReportar(autorId: number): boolean {
    return this.puede('REPORTAR') && !this.esPropio(autorId);
  }

  // ---- Consultas ----
  filtrarTemas(filtro: FiltroTemas): TemaVista[] {
    const texto = this.normalizar(filtro.texto);
    const temas = this.temasPublicos().filter(
      (t) =>
        (!texto || this.normalizar(`${t.titulo} ${t.contenido}`).includes(texto)) &&
        (filtro.categoriaId === null || t.categoriaId === filtro.categoriaId) &&
        (filtro.autorId === null || t.autorId === filtro.autorId),
    );
    // temasPublicos ya viene ordenado por fecha
    return filtro.orden === 'encendidos' ? temas.sort(this.porLena) : temas;
  }

  echeLena(tema: Tema): boolean {
    const yo = this.usuarioActual();
    return !!yo && (tema.lena ?? []).includes(yo.id);
  }

  lenaRecibida(usuarioId: number): number {
    return this.temasDe(usuarioId).reduce((total, t) => total + t.totalLena, 0);
  }

  temaPorId(id: number): TemaVista | undefined {
    const tema = this.todosLosTemas().find((t) => t.id === id);
    if (tema?.baneado && !this.puede('MODERAR')) return undefined;
    return tema;
  }

  autorDeTema(tema: Tema): Autor {
    return this.autorPorId(tema.autorId, tema.autorUsername);
  }

  comentariosDeTema(temaId: number): ComentarioVista[] {
    const verBaneados = this.puede('MODERAR');
    return this.vistasComentarios()
      .filter((c) => c.temaId === temaId && (verBaneados || !c.baneado))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  temasDe(usuarioId: number): TemaVista[] {
    return this.todosLosTemas().filter((t) => t.autorId === usuarioId && !t.baneado);
  }

  totalComentariosDe(usuarioId: number): number {
    return this.listaComentarios().filter((c) => c.autorId === usuarioId && !c.baneado).length;
  }

  temasEnCategoria(categoriaId: number): number {
    return this.listaTemas().filter((t) => t.categoriaId === categoriaId).length;
  }

  // Las validaciones de unicidad usan lo que ya está cargado; el backend igual valida al guardar
  existeUsername(username: string, excluirId?: number): boolean {
    const buscado = username.trim().toLowerCase();
    return this.listaUsuarios().some((u) => u.username.toLowerCase() === buscado && u.id !== excluirId);
  }

  existeEmail(email: string, excluirId?: number): boolean {
    const buscado = email.trim().toLowerCase();
    return this.listaUsuarios().some((u) => u.email.toLowerCase() === buscado && u.id !== excluirId);
  }

  existeCategoria(nombre: string, excluirId?: number): boolean {
    const buscado = this.normalizar(nombre);
    return this.listaCategorias().some(
      (c) => this.normalizar(c.nombre) === buscado && c.id !== excluirId,
    );
  }

  // ---- Autenticación ----
  async iniciarSesion(identificador: string, password: string): Promise<Resultado<Usuario>> {
    try {
      const login = await firstValueFrom(this.usuariosApi.login(identificador, password));
      // con el token guardado se piden los datos completos de la cuenta
      this.sesion.iniciar(login.token, this.usuarioMinimo(login.usuarioId, login.nombreUsuario, login.rol));
      const usuario = aUsuario(await firstValueFrom(this.usuariosApi.obtener(login.usuarioId)));
      if (!usuario.activo) {
        this.sesion.cerrar();
        return this.error('Tu cuenta está desactivada. Contacta a un administrador.');
      }
      this.sesion.iniciar(login.token, usuario);
      await this.recargar();
      return this.exito(`¡Hola de nuevo, ${usuario.nombreCompleto.split(' ')[0]}!`, usuario);
    } catch (e) {
      this.sesion.cerrar();
      if (this.esEstado(e, 401)) return this.error('Usuario o contraseña incorrectos.');
      return this.error(mensajeDeError(e, 'No se pudo iniciar sesión.'));
    }
  }

  cerrarSesion(): void {
    this.sesion.cerrar();
    this.listaUsuarios.set([]);
    this.listaReportes.set([]);
    this.listaRoles.set([]);
    this.notificaciones.mostrar('Cerraste tu sesión. ¡Vuelve pronto!');
  }

  async registrar(datos: DatosRegistro): Promise<Resultado<Usuario>> {
    try {
      await firstValueFrom(
        this.usuariosApi.crear({
          nombreUsuario: datos.username.trim(),
          correo: datos.email.trim().toLowerCase(),
          nombreCompleto: datos.nombreCompleto.trim(),
          clave: datos.password,
        }),
      );
    } catch (e) {
      return this.error(mensajeDeError(e, 'No se pudo crear la cuenta.'));
    }
    const login = await this.iniciarSesion(datos.username.trim(), datos.password);
    return login.ok ? this.exito('¡Tu cuenta quedó creada! Ya puedes participar en el foro.', login.dato) : login;
  }

  async solicitarCodigoRecuperacion(email: string): Promise<Resultado<string>> {
    try {
      const r = await firstValueFrom(this.usuariosApi.solicitarCodigo(email.trim().toLowerCase()));
      return { ok: true, mensaje: r.mensaje, dato: r.codigo };
    } catch (e) {
      if (this.esEstado(e, 404)) return this.error('No encontramos una cuenta asociada a ese correo.');
      return this.error(mensajeDeError(e, 'No se pudo generar el código.'));
    }
  }

  async restablecerPassword(email: string, codigo: string, nueva: string): Promise<Resultado> {
    try {
      await firstValueFrom(this.usuariosApi.restablecerClave(email.trim().toLowerCase(), codigo.trim(), nueva));
      return this.exito('Tu contraseña se actualizó. Ya puedes iniciar sesión.');
    } catch (e) {
      return this.error(mensajeDeError(e, 'El código no es válido o ya expiró.'));
    }
  }

  // ---- Perfil ----
  async actualizarPerfil(datos: { nombreCompleto: string; email: string }): Promise<Resultado> {
    const yo = this.usuarioActual();
    if (!yo || !this.puede('EDITAR_PERFIL')) return this.sinPermiso();
    try {
      const actualizado = await firstValueFrom(
        this.usuariosApi.actualizar(yo.id, {
          nombreCompleto: datos.nombreCompleto.trim(),
          correo: datos.email.trim().toLowerCase(),
        }),
      );
      this.sesion.actualizarUsuario(aUsuario(actualizado));
      return this.exito('Tus datos se guardaron correctamente.');
    } catch (e) {
      return this.error(mensajeDeError(e, 'No se pudieron guardar tus datos.'));
    }
  }

  async cambiarPassword(actual: string, nueva: string): Promise<Resultado> {
    const yo = this.usuarioActual();
    if (!yo) return this.sinPermiso();
    try {
      await firstValueFrom(
        this.usuariosApi.actualizar(yo.id, {
          nombreCompleto: yo.nombreCompleto,
          correo: yo.email,
          clave: nueva,
          claveActual: actual,
        }),
      );
      return this.exito('Tu contraseña se cambió correctamente.');
    } catch (e) {
      return this.error(mensajeDeError(e, 'La contraseña actual no es correcta.'));
    }
  }

  // ---- Temas ----
  async crearTema(datos: DatosTema): Promise<Resultado<Tema>> {
    if (!this.usuarioActual() || !this.puede('PUBLICAR')) return this.sinPermiso();
    return this.ejecutar(
      async () => {
        const creado = await firstValueFrom(this.foroApi.crearTema(this.limpiarTema(datos)));
        return aTema(creado, this.baneados);
      },
      'Tu tema ya está publicado.',
      'No se pudo publicar el tema.',
    );
  }

  async editarTema(id: number, datos: DatosTema): Promise<Resultado> {
    const tema = this.buscarTema(id);
    if (!tema) return this.error('El tema no existe.');
    if (!this.puedeGestionar(tema.autorId)) return this.sinPermiso();
    return this.hacer(
      () => firstValueFrom(this.foroApi.editarTema(id, this.limpiarTema(datos))),
      'Los cambios del tema se guardaron.',
      'No se pudo guardar el tema.',
    );
  }

  async eliminarTema(id: number): Promise<Resultado> {
    const tema = this.buscarTema(id);
    if (!tema) return this.error('El tema no existe.');
    if (!this.puedeGestionar(tema.autorId)) return this.sinPermiso();
    return this.hacer(
      () => firstValueFrom(this.foroApi.eliminarTema(id)),
      'El tema se eliminó.',
      'No se pudo eliminar el tema.',
    );
  }

  // ---- Leña (el "me gusta" del foro) ----
  async echarLena(temaId: number): Promise<Resultado> {
    const yo = this.usuarioActual();
    if (!yo || !this.puede('ECHAR_LENA')) return this.sinPermiso();
    const tema = this.buscarTema(temaId);
    if (!tema || tema.baneado) return this.error('Este tema ya no está disponible.');

    const yaEcho = tema.lena.includes(yo.id);
    try {
      const respuesta = await firstValueFrom(
        yaEcho ? this.foroApi.quitarLena(temaId) : this.foroApi.echarLena(temaId),
      );
      const actualizado = aTema(respuesta, this.baneados);
      this.listaTemas.update((lista) => lista.map((t) => (t.id === temaId ? actualizado : t)));
      return this.exito(yaEcho ? 'Quitaste tu leña de este tema.' : '¡Le echaste leña al tema!');
    } catch (e) {
      return this.error(mensajeDeError(e, 'No se pudo registrar tu leña.'));
    }
  }

  // ---- Comentarios ----
  async comentar(temaId: number, contenido: string): Promise<Resultado<Comentario>> {
    if (!this.usuarioActual() || !this.puede('COMENTAR')) return this.sinPermiso();
    if (!this.temaVisible(temaId)) return this.error('No puedes comentar en este tema.');
    return this.ejecutar(
      async () => aComentario(await firstValueFrom(this.foroApi.comentar(temaId, contenido.trim())), this.baneados),
      'Tu comentario se publicó.',
      'No se pudo publicar el comentario.',
    );
  }

  async editarComentario(id: number, contenido: string): Promise<Resultado> {
    const comentario = this.buscarComentario(id);
    if (!comentario) return this.error('El comentario no existe.');
    if (!this.puedeGestionar(comentario.autorId)) return this.sinPermiso();
    return this.hacer(
      () => firstValueFrom(this.foroApi.editarComentario(id, contenido.trim())),
      'El comentario se actualizó.',
      'No se pudo guardar el comentario.',
    );
  }

  async eliminarComentario(id: number): Promise<Resultado> {
    const comentario = this.buscarComentario(id);
    if (!comentario) return this.error('El comentario no existe.');
    if (!this.puedeGestionar(comentario.autorId)) return this.sinPermiso();
    return this.hacer(
      () => firstValueFrom(this.foroApi.eliminarComentario(id)),
      'El comentario se eliminó.',
      'No se pudo eliminar el comentario.',
    );
  }

  // ---- Reportes y moderación ----
  async reportar(tipo: TipoContenido, contenidoId: number, motivo: string): Promise<Resultado> {
    const yo = this.usuarioActual();
    const autorId = this.autorDe(tipo, contenidoId);
    if (!yo || autorId === undefined || !this.puedeReportar(autorId)) return this.sinPermiso();
    try {
      await firstValueFrom(this.moderacionApi.reportar(tipo, contenidoId, motivo.trim()));
      if (this.puede('MODERAR')) await this.recargar();
      return this.exito('Gracias por avisar. La moderación revisará tu reporte.');
    } catch (e) {
      return this.error(mensajeDeError(e, 'No se pudo enviar el reporte.'));
    }
  }

  // Banear = crear una sanción OCULTAR en ms-moderacion y cerrar los reportes pendientes
  async banear(tipo: TipoContenido, contenidoId: number, motivo: string): Promise<Resultado> {
    if (!this.puede('MODERAR')) return this.sinPermiso();
    if (this.autorDe(tipo, contenidoId) === undefined) return this.error('El contenido ya no existe.');
    const pendientes = this.listaReportes().filter(
      (r) => r.tipo === tipo && r.contenidoId === contenidoId && r.estado === 'PENDIENTE',
    );
    return this.ejecutar(
      async () => {
        await firstValueFrom(
          this.moderacionApi.sancionar({
            tipoContenido: tipo,
            idContenido: contenidoId,
            tipoSancion: 'OCULTAR',
            motivo: motivo.trim(),
            reporteId: pendientes[0]?.id,
          }),
        );
        for (const r of pendientes.slice(1)) {
          await firstValueFrom(this.moderacionApi.cambiarEstadoReporte(r.id, 'RESUELTO'));
        }
      },
      tipo === 'TEMA' ? 'El tema quedó baneado.' : 'El comentario quedó baneado.',
      'No se pudo banear el contenido.',
    );
  }

  async quitarBaneo(tipo: TipoContenido, contenidoId: number): Promise<Resultado> {
    if (!this.puede('MODERAR')) return this.sinPermiso();
    const baneo = this.baneados.get(claveContenido(tipo, contenidoId));
    if (!baneo) return this.error('Ese contenido no está baneado.');
    return this.hacer(
      () => firstValueFrom(this.moderacionApi.revocar(baneo.sancionId)),
      'Se quitó el baneo; el contenido vuelve a ser visible.',
      'No se pudo quitar el baneo.',
    );
  }

  async descartarReporte(id: number): Promise<Resultado> {
    if (!this.puede('MODERAR')) return this.sinPermiso();
    return this.hacer(
      () => firstValueFrom(this.moderacionApi.cambiarEstadoReporte(id, 'DESCARTADO')),
      'Reporte descartado.',
      'No se pudo descartar el reporte.',
    );
  }

  // ---- Administración ----
  async cambiarRol(usuarioId: number, rol: Rol): Promise<Resultado> {
    if (!this.puede('ADMINISTRAR')) return this.sinPermiso();
    if (this.esPropio(usuarioId)) return this.error('No puedes cambiar tu propio rol.');
    const usuario = this.listaUsuarios().find((u) => u.id === usuarioId);
    const rolId = this.listaRoles().find((r) => r.nombre.toUpperCase() === rol)?.id;
    if (!usuario) return this.error('El usuario no existe.');
    if (rolId === undefined) return this.error('No se encontró el rol seleccionado.');
    return this.hacer(
      () =>
        firstValueFrom(
          this.usuariosApi.actualizar(usuarioId, {
            correo: usuario.email,
            nombreCompleto: usuario.nombreCompleto,
            rolId,
          }),
        ),
      `${usuario.username} ahora tiene el rol ${NOMBRE_ROL[rol]}.`,
      'No se pudo cambiar el rol.',
    );
  }

  async cambiarEstado(usuarioId: number, activo: boolean): Promise<Resultado> {
    if (!this.puede('ADMINISTRAR')) return this.sinPermiso();
    if (this.esPropio(usuarioId)) return this.error('No puedes desactivar tu propia cuenta.');
    const usuario = this.listaUsuarios().find((u) => u.id === usuarioId);
    if (!usuario) return this.error('El usuario no existe.');
    return this.hacer(
      () =>
        firstValueFrom(
          this.usuariosApi.actualizar(usuarioId, {
            correo: usuario.email,
            nombreCompleto: usuario.nombreCompleto,
            activo,
          }),
        ),
      `La cuenta de ${usuario.username} quedó ${activo ? 'activa' : 'desactivada'}.`,
      'No se pudo cambiar el estado de la cuenta.',
    );
  }

  async crearCategoria(datos: DatosCategoria): Promise<Resultado<Categoria>> {
    if (!this.puede('ADMINISTRAR')) return this.sinPermiso();
    if (this.existeCategoria(datos.nombre)) return this.error('Ya existe una categoría con ese nombre.');
    return this.ejecutar(
      async () => aCategoria(await firstValueFrom(this.foroApi.crearCategoria(this.limpiarCategoria(datos)))),
      `Se creó la categoría ${datos.nombre.trim()}.`,
      'No se pudo crear la categoría.',
    );
  }

  async editarCategoria(id: number, datos: DatosCategoria): Promise<Resultado> {
    if (!this.puede('ADMINISTRAR')) return this.sinPermiso();
    if (this.existeCategoria(datos.nombre, id)) return this.error('Ya existe una categoría con ese nombre.');
    return this.hacer(
      () => firstValueFrom(this.foroApi.editarCategoria(id, this.limpiarCategoria(datos))),
      'La categoría se actualizó.',
      'No se pudo guardar la categoría.',
    );
  }

  async eliminarCategoria(id: number): Promise<Resultado> {
    if (!this.puede('ADMINISTRAR')) return this.sinPermiso();
    const total = this.temasEnCategoria(id);
    if (total > 0) {
      return this.error(`No se puede eliminar: la categoría tiene ${total} tema(s) asociados.`);
    }
    return this.hacer(
      () => firstValueFrom(this.foroApi.eliminarCategoria(id)),
      'La categoría se eliminó.',
      'No se pudo eliminar la categoría.',
    );
  }

  // ---- Apoyo interno ----
  // Igual que ejecutar, pero sin devolver lo que respondió la API
  private hacer(accion: () => Promise<unknown>, mensajeOk: string, mensajeError: string): Promise<Resultado> {
    return this.ejecutar(async () => {
      await accion();
    }, mensajeOk, mensajeError);
  }

  // Llama a la API, recarga los datos y avisa el resultado con un toast
  private async ejecutar<T>(accion: () => Promise<T>, mensajeOk: string, mensajeError: string): Promise<Resultado<T>> {
    try {
      const dato = await accion();
      await this.recargar();
      return this.exito(mensajeOk, dato);
    } catch (e) {
      return this.error(mensajeDeError(e, mensajeError));
    }
  }

  private aVistaTema(tema: Tema): TemaVista {
    const categoria = this.listaCategorias().find((c) => c.id === tema.categoriaId);
    const totalLena = (tema.lena ?? []).length;
    return {
      ...tema,
      autor: this.nombreDe(tema.autorId, tema.autorUsername),
      categoria: categoria?.nombre ?? 'Sin categoría',
      categoriaIcono: categoria?.icono ?? 'bi-chat-square-text',
      totalComentarios: this.listaComentarios().filter((c) => c.temaId === tema.id && !c.baneado).length,
      totalLena,
      nivel: nivelDeFuego(totalLena),
    };
  }

  private autorPorId(id: number, username: string): Autor {
    const usuario = this.listaUsuarios().find((u) => u.id === id) ??
      (this.usuarioActual()?.id === id ? this.usuarioActual() : null);
    return usuario
      ? {
          id,
          username: usuario.username,
          nombreCompleto: usuario.nombreCompleto,
          rol: usuario.rol,
          fechaRegistro: usuario.fechaRegistro,
        }
      : { id, username, nombreCompleto: username };
  }

  private nombreDe(id: number, username: string): string {
    return this.autorPorId(id, username).nombreCompleto;
  }

  private usuarioMinimo(id: number, username: string, rol: string): Usuario {
    return {
      id,
      username,
      email: '',
      nombreCompleto: username,
      rol: aUsuario({ id, nombreUsuario: username, correo: '', nombreCompleto: username, activo: true, fechaRegistro: '', rol }).rol,
      activo: true,
      fechaRegistro: '',
    };
  }

  private porLena(a: TemaVista, b: TemaVista): number {
    return b.totalLena - a.totalLena || b.fechaCreacion.localeCompare(a.fechaCreacion);
  }

  private buscarTema(id: number): Tema | undefined {
    return this.listaTemas().find((t) => t.id === id);
  }

  private buscarComentario(id: number): Comentario | undefined {
    return this.listaComentarios().find((c) => c.id === id);
  }

  private temaVisible(temaId: number): boolean {
    const tema = this.buscarTema(temaId);
    return !!tema && !tema.baneado;
  }

  private autorDe(tipo: TipoContenido, id: number): number | undefined {
    return tipo === 'TEMA' ? this.buscarTema(id)?.autorId : this.buscarComentario(id)?.autorId;
  }

  private limpiarTema(datos: DatosTema): DatosTema {
    return { titulo: datos.titulo.trim(), contenido: datos.contenido.trim(), categoriaId: datos.categoriaId };
  }

  private limpiarCategoria(datos: DatosCategoria): DatosCategoria {
    return { nombre: datos.nombre.trim(), descripcion: datos.descripcion.trim(), icono: datos.icono };
  }

  private esEstado(error: unknown, estado: number): boolean {
    return (error as { status?: number })?.status === estado;
  }

  private normalizar(texto: string): string {
    return texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim();
  }

  private exito<T>(mensaje: string, dato?: T): Resultado<T> {
    this.notificaciones.exito(mensaje);
    return { ok: true, mensaje, dato };
  }

  private error<T>(mensaje: string): Resultado<T> {
    this.notificaciones.error(mensaje);
    return { ok: false, mensaje };
  }

  private sinPermiso<T>(): Resultado<T> {
    return this.error('No tienes permiso para realizar esta acción.');
  }
}
