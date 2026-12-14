import { signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { provideRouter, Router } from '@angular/router';
import { crearApis, proveerApis, sesionComo } from '../../testing/fixtures';
import { ForoFacade } from '../facades/foro.facade';
import { nivelDeFuego, TemaVista } from '../models';
import { NotificacionService } from '../services/notificacion.service';
import { Avatar } from './avatar/avatar';
import { BotonLena } from './boton-lena/boton-lena';
import { DialogoConfirmacion } from './dialogo-confirmacion/dialogo-confirmacion';
import { DialogoMotivo } from './dialogo-motivo/dialogo-motivo';
import { ErrorCampo } from './error-campo/error-campo';
import { EstadoVacio } from './estado-vacio/estado-vacio';
import { Footer } from './footer/footer';
import { Logo } from './logo/logo';
import { Navbar } from './navbar/navbar';
import { NivelFuegoBadge } from './nivel-fuego/nivel-fuego';
import { ReglasPassword } from './reglas-password/reglas-password';
import { TemaCard } from './tema-card/tema-card';
import { Toasts } from './toasts/toasts';

const TEMA: TemaVista = {
  id: 10,
  titulo: 'Angular con signals',
  contenido: 'Contenido',
  categoriaId: 1,
  autorId: 3,
  autorUsername: 'pepe',
  fechaCreacion: '2026-03-01T10:00:00',
  baneado: false,
  lena: [1, 2],
  autor: 'Pepe Pérez',
  categoria: 'Tecnología',
  categoriaIcono: 'bi-cpu',
  totalComentarios: 2,
  totalLena: 2,
  nivel: nivelDeFuego(2),
};

function preparar(idUsuario: number | null) {
  sesionComo(idUsuario);
  const apis = crearApis();
  TestBed.configureTestingModule({ providers: [provideRouter([]), ...proveerApis(apis)] });
  return apis;
}

function montar<T>(tipo: Type<T>, inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(tipo);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, cmp: fixture.componentInstance };
}

describe('componentes de presentación', () => {
  beforeEach(() => preparar(null));
  afterEach(() => sessionStorage.clear());

  it('Avatar muestra iniciales y un color estable', () => {
    const { el } = montar(Avatar, { nombre: 'Pepe Pérez González', tamano: 40 });
    const span = el.querySelector('span')!;
    expect(span.textContent!.trim()).toBe('PP');
    expect(span.style.width).toBe('40px');
    expect(span.style.background).not.toBe('');
  });

  it('Logo con y sin texto', () => {
    const { el, fixture } = montar(Logo, { claro: true });
    expect(el.textContent).toContain('La Fogata');
    expect(el.querySelector('.logo-claro')).not.toBeNull();
    fixture.componentRef.setInput('conTexto', false);
    fixture.detectChanges();
    expect(el.textContent).not.toContain('La Fogata');
  });

  it('EstadoVacio muestra título y mensaje opcional', () => {
    const { el, fixture } = montar(EstadoVacio, { titulo: 'Nada', mensaje: 'Sin datos' });
    expect(el.textContent).toContain('Nada');
    expect(el.textContent).toContain('Sin datos');
    fixture.componentRef.setInput('mensaje', '');
    fixture.detectChanges();
    expect(el.querySelector('p')).toBeNull();
  });

  it('NivelFuegoBadge muestra el nivel', () => {
    const { el } = montar(NivelFuegoBadge, { nivel: nivelDeFuego(12) });
    expect(el.querySelector('.nivel-INCENDIO')).not.toBeNull();
  });

  it('ReglasPassword marca las reglas cumplidas', () => {
    const { el, fixture } = montar(ReglasPassword, { valor: 'Clave123!' });
    expect(el.querySelectorAll('li.ok').length).toBe(5);
    fixture.componentRef.setInput('valor', null);
    fixture.detectChanges();
    expect(el.querySelectorAll('li.ok').length).toBe(0);
  });

  it('Footer muestra el año actual', () => {
    const { el } = montar(Footer);
    expect(el.textContent).toContain(String(new Date().getFullYear()));
  });

  it('ErrorCampo solo muestra el error cuando el campo fue tocado', () => {
    const intacto = montar(ErrorCampo, { control: new FormControl('', Validators.required) });
    expect(intacto.el.textContent!.trim()).toBe('');
    const control = new FormControl('', Validators.required);
    control.markAsTouched();
    const { el } = montar(ErrorCampo, { control, mensajes: { required: 'Falta' } });
    expect(el.textContent).toContain('Falta');
  });

  it('DialogoConfirmacion emite confirmar y cancelar', () => {
    const { el, fixture, cmp } = montar(DialogoConfirmacion, { abierto: true, mensaje: '¿Seguro?', peligro: false });
    const confirmar = vi.fn();
    const cancelar = vi.fn();
    cmp.confirmar.subscribe(confirmar);
    cmp.cancelar.subscribe(cancelar);
    expect(el.textContent).toContain('¿Seguro?');
    const botones = el.querySelectorAll('button');
    botones[0].click();
    botones[1].click();
    botones[2].click();
    expect(cancelar).toHaveBeenCalledTimes(2);
    expect(confirmar).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('abierto', false);
    fixture.detectChanges();
    expect(el.querySelector('.modal')).toBeNull();
  });

  it('DialogoMotivo valida el motivo, usa sugerencias y emite el texto limpio', () => {
    const { el, fixture, cmp } = montar(DialogoMotivo, { abierto: true, motivoInicial: '' });
    const confirmar = vi.fn();
    const cancelar = vi.fn();
    cmp.confirmar.subscribe(confirmar);
    cmp.cancelar.subscribe(cancelar);
    cmp.enviar();
    fixture.detectChanges();
    expect(confirmar).not.toHaveBeenCalled();
    expect(el.querySelector('.invalid-feedback')).not.toBeNull();
    const sugerencia = [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Spam'))!;
    sugerencia.click();
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(confirmar).toHaveBeenCalledWith('Spam o publicidad');
    (el.querySelector('.btn-close') as HTMLButtonElement).click();
    expect(cancelar).toHaveBeenCalled();
  });
});

describe('componentes que usan la fachada', () => {
  afterEach(() => sessionStorage.clear());

  it('BotonLena sin sesión lleva al login', async () => {
    preparar(null);
    await TestBed.inject(ForoFacade).listo();
    const { el } = montar(BotonLena, { tema: TEMA });
    expect(el.querySelector('a')?.getAttribute('href')).toContain('/login');
  });

  it('BotonLena con sesión echa leña', async () => {
    const apis = preparar(1);
    const foro = TestBed.inject(ForoFacade);
    await foro.listo();
    const { el } = montar(BotonLena, { tema: foro.temaPorId(10)! });
    const boton = el.querySelector('button')!;
    expect(boton.textContent).toContain('Leña echada');
    boton.click();
    expect(apis.foroApi.quitarLena).toHaveBeenCalledWith(10);
  });

  it('TemaCard muestra los datos del tema', () => {
    preparar(null);
    const { el } = montar(TemaCard, { tema: TEMA });
    expect(el.textContent).toContain('Angular con signals');
    expect(el.textContent).toContain('Pepe Pérez');
  });

  it('Toasts muestra y cierra notificaciones', () => {
    preparar(null);
    const servicio = TestBed.inject(NotificacionService);
    servicio.exito('Listo');
    servicio.error('Error');
    servicio.mostrar('Info');
    const { el, fixture } = montar(Toasts);
    expect(el.querySelectorAll('.toast').length).toBe(3);
    (el.querySelector('.btn-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.toast').length).toBe(2);
  });

  it('Navbar abre menús, los cierra al navegar y cierra sesión', async () => {
    preparar(1);
    const router = TestBed.inject(Router);
    const { el, fixture, cmp } = montar(Navbar);
    expect(el.textContent).toContain('Administrador');
    const c = cmp as unknown as { menuAbierto: ReturnType<typeof signal<boolean>>; cuentaAbierta: ReturnType<typeof signal<boolean>> };
    cmp.alternarMenu();
    cmp.alternarCuenta();
    expect(c.menuAbierto()).toBe(true);
    expect(c.cuentaAbierta()).toBe(true);
    await router.navigateByUrl('/');
    expect(c.menuAbierto()).toBe(false);
    expect(c.cuentaAbierta()).toBe(false);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    cmp.cerrarSesion();
    fixture.detectChanges();
    expect(navegar).toHaveBeenCalledWith(['/']);
    expect(TestBed.inject(ForoFacade).estaAutenticado()).toBe(false);
  });
});
