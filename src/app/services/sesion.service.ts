import { Injectable, computed, inject, signal } from '@angular/core';
import { PRIVILEGIOS_POR_ROL, Privilegio, Usuario } from '../models';
import { AlmacenamientoService } from './almacenamiento.service';

const CLAVE_SESION = 'sesion';

interface SesionGuardada {
  token: string;
  usuario: Usuario;
}

// Estado de la sesión con signals: guarda el JWT y los datos del usuario que inició sesión.
// Los componentes que leen estas señales se actualizan solos (patrón Observer).
@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly almacenamiento = inject(AlmacenamientoService);
  private readonly sesion = signal<SesionGuardada | null>(
    this.almacenamiento.leer<SesionGuardada>(CLAVE_SESION),
  );

  readonly token = computed(() => this.sesion()?.token ?? null);
  readonly usuarioActual = computed<Usuario | null>(() => this.sesion()?.usuario ?? null);
  readonly estaAutenticado = computed(() => this.usuarioActual() !== null);
  readonly rol = computed(() => this.usuarioActual()?.rol ?? null);

  iniciar(token: string, usuario: Usuario): void {
    const datos = { token, usuario };
    this.sesion.set(datos);
    this.almacenamiento.guardar(CLAVE_SESION, datos);
  }

  actualizarUsuario(usuario: Usuario): void {
    const actual = this.sesion();
    if (actual) this.iniciar(actual.token, usuario);
  }

  cerrar(): void {
    this.sesion.set(null);
    this.almacenamiento.borrar(CLAVE_SESION);
  }

  tienePrivilegio(privilegio: Privilegio): boolean {
    const rol = this.rol();
    return rol !== null && PRIVILEGIOS_POR_ROL[rol].includes(privilegio);
  }
}
