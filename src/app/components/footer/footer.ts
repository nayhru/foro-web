import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Logo } from '../logo/logo';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, Logo],
  template: `
    <footer class="pie mt-5">
      <div class="container py-4">
        <div class="row g-3 align-items-center">
          <div class="col-12 col-md-6 text-center text-md-start">
            <app-logo [tamano]="28" />
            <p class="small texto-suave mb-0 mt-1">Juntémonos a conversar alrededor del fuego.</p>
          </div>
          <div class="col-12 col-md-6 text-center text-md-end small">
            <a routerLink="/" class="me-3">Temas</a>
            <a routerLink="/registro" class="me-3">Crear cuenta</a>
            <a routerLink="/recuperar">¿Olvidaste tu contraseña?</a>
          </div>
        </div>
        <p class="text-center small texto-suave mb-0 mt-3">
          La Fogata {{ anio }} · Desarrollo Full Stack III
        </p>
      </div>
    </footer>
  `,
  styles: `
    .pie {
      background: var(--lf-superficie);
      border-top: 1px solid var(--lf-borde);
    }
  `,
})
export class Footer {
  protected readonly anio = new Date().getFullYear();
}
