import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { Auth } from '../services/auth';

const CART_TOKEN_KEY = 'smarthub_cart_token';

function isAuthEndpoint(url: string): boolean {
  return /\/auth\/(login|register|refresh|forgot-password|reset-password|resend-confirmation-email)/.test(url);
}

// Attaches the JWT access token to API calls, attaches the guest cart token to
// cart calls when anonymous, and retries a request once after a token refresh
// when the API answers 401.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const token = auth.accessToken;
  const guestCartToken = localStorage.getItem(CART_TOKEN_KEY);

  let headers: Record<string, string> = {};
  if (token && !isAuthEndpoint(req.url)) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!token && guestCartToken && req.url.includes('/cart')) {
    headers['X-Cart-Token'] = guestCartToken;
  }
  const authedReq = Object.keys(headers).length ? req.clone({ setHeaders: headers }) : req;

  return next(authedReq).pipe(
    catchError((err: unknown) => {
      const httpErr = err as HttpErrorResponse;
      if (httpErr.status !== 401 || isAuthEndpoint(req.url) || !auth.refreshToken) {
        return throwError(() => err);
      }
      return auth.refresh().pipe(
        switchMap(ok => {
          if (!ok) return throwError(() => err);
          const retry = req.clone({ setHeaders: { Authorization: `Bearer ${auth.accessToken}` } });
          return next(retry);
        }),
      );
    }),
  );
};
