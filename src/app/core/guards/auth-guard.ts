import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';
import { getSafeReturnUrl } from '../security/return-url';

export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  // `hasValidSession` checks the restored user, both tokens and the
  // refresh-token expiry. It is a UI gate only: the backend still
  // enforces authorization on every request, and an expired access token
  // is renewed by the interceptor on 401. A merely-present user object
  // in localStorage is NOT treated as a valid session.
  if (auth.hasValidSession()) return true;
  // Drop a stale/expired session so the UI does not keep showing a
  // signed-in state after redirecting to login.
  auth.clearSession();
  const returnUrl = getSafeReturnUrl(state?.url);
  return router.createUrlTree(
    ['/user/login'],
    returnUrl ? { queryParams: { returnUrl } } : undefined,
  );
};
