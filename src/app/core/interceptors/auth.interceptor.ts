import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { Auth } from '../services/auth';
import {
  isAuthEndpointUrl,
  isCartClaimUrl,
  isCartSessionUrl,
  isCartUrl,
  isTrustedApiUrl,
} from '../security/trusted-origin';

const CART_TOKEN_KEY = 'smarthub_cart_token';

/** Marks a request that has already been retried once after a refresh. */
export const AUTH_RETRY = new HttpContextToken<boolean>(() => false);

// Attaches the JWT access token ONLY to trusted backend requests, attaches
// the guest cart token ONLY to trusted cart requests when anonymous (and
// to claim requests, which per Swagger require BOTH tokens), and retries
// a request exactly once after a single shared token refresh on 401.
//
// Tokens are NEVER sent to untrusted origins, even if the URL happens to
// contain the API hostname as a substring, a path segment, or a query
// parameter. See `core/security/trusted-origin.ts`.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const trusted = isTrustedApiUrl(req.url);
  const token = trusted ? auth.accessToken : null;
  const guestCartToken = trusted ? localStorage.getItem(CART_TOKEN_KEY) : null;

  let authedReq = req;
  if (trusted) {
    const headers: Record<string, string> = {};

    // JWT: trusted API only, never on auth endpoints, never over an
    // explicitly configured Authorization header.
    if (token && !isAuthEndpointUrl(req.url) && !req.headers.has('Authorization')) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Guest cart token: trusted cart requests only, never on the session
    // endpoint that issues it. Claim requires BOTH tokens (Swagger:
    // `POST /cart/{id}/claim` security is Bearer + GuestCartToken).
    // Every other cart request uses Bearer OR guest token, never both.
    if (isCartUrl(req.url) && !isCartSessionUrl(req.url) && guestCartToken) {
      if (isCartClaimUrl(req.url)) {
        if (!req.headers.has('X-Cart-Token')) headers['X-Cart-Token'] = guestCartToken;
      } else if (!token && !req.headers.has('X-Cart-Token')) {
        headers['X-Cart-Token'] = guestCartToken;
      }
    }

    if (Object.keys(headers).length > 0) {
      authedReq = req.clone({ setHeaders: headers });
    }
  }

  return next(authedReq).pipe(
    catchError((err: unknown) => {
      const httpErr = err as HttpErrorResponse;
      // Only a trusted, non-auth request that has not been retried yet may
      // trigger a refresh. The refresh request itself is an auth endpoint,
      // so it can never recurse here. A failed refresh resolves `false`
      // and the original 401 is re-thrown — exactly once, no loop.
      if (
        httpErr.status !== 401 ||
        !trusted ||
        isAuthEndpointUrl(req.url) ||
        req.context.get(AUTH_RETRY) ||
        !auth.refreshToken
      ) {
        // 401 on an authenticated request with nothing to refresh with:
        // the session is dead, end it instead of leaving the UI signed in.
        if (
          httpErr.status === 401 &&
          trusted &&
          !isAuthEndpointUrl(req.url) &&
          !req.context.get(AUTH_RETRY) &&
          authedReq.headers.has('Authorization')
        ) {
          auth.expireSession();
        }
        return throwError(() => err);
      }
      return auth.refreshShared().pipe(
        switchMap((ok) => {
          if (!ok) {
            // Rejected refresh already cleared the session; send the user to
            // login if they are on a protected page. A transient failure keeps
            // the session (and just surfaces the original 401).
            if (!auth.refreshToken) auth.expireSession();
            return throwError(() => err);
          }
          const newToken = auth.accessToken;
          if (!newToken) return throwError(() => err);
          const retry = authedReq.clone({
            context: req.context.set(AUTH_RETRY, true),
            setHeaders: { Authorization: `Bearer ${newToken}` },
          });
          return next(retry);
        }),
      );
    }),
  );
};
