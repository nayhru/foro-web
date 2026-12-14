import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { NotificacionService } from '../services/notificacion.service';
import { SesionService } from '../services/sesion.service';

// Agrega el token JWT a cada llamada hacia los microservicios
export const tokenInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(SesionService).token();
  if (!token || !req.url.startsWith('/api/')) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};

// Si el token venció (401) se cierra la sesión y se manda al login
export const sesionExpiradaInterceptor: HttpInterceptorFn = (req, next) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  const notificaciones = inject(NotificacionService);
  return next(req).pipe(
    catchError((error: unknown) => {
      const esLogin = req.url.startsWith('/api/auth/');
      if (error instanceof HttpErrorResponse && error.status === 401 && !esLogin && sesion.token()) {
        sesion.cerrar();
        notificaciones.error('Tu sesión expiró. Inicia sesión nuevamente.');
        void router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
