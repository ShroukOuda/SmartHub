import { ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { firstValueFrom, of, timeout, catchError } from 'rxjs';
import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { Auth } from './core/services/auth';
import { Cart } from './features/cart/services/cart';

// Runs once at startup:
// 1. When a session is restored from storage and its access token is
//    already known-expired, renew it before the first request instead of
//    waiting for a 401. Never blocks startup for long and never throws.
// 2. When a signed-in session ends (logout, rejected refresh, logout in
//    another tab) drop the cached cart and guest-cart credentials so the
//    next person on this browser does not inherit them.
export function initAuthSession(): Promise<unknown> {
  const auth = inject(Auth);
  const cart = inject(Cart);
  auth.sessionEnded$.subscribe(() => cart.clear());
  if (auth.hasValidSession() && auth.isAccessTokenExpired()) {
    return firstValueFrom(
      auth.refreshShared().pipe(
        timeout(5000),
        catchError(() => of(false)),
      ),
    );
  }
  return Promise.resolve();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAppInitializer(initAuthSession),
  ]
};
