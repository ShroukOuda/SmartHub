// Trusted-origin helpers for the auth interceptor.
//
// Security rule: JWTs and guest-cart tokens are attached ONLY to requests
// whose origin exactly equals the configured backend origin
// (`environment.apiOrigin`). Never use substring matching
// (`url.includes(...)` / `url.indexOf(...)`): a hostile host such as
// `https://smarthub.runasp.net.evil.example/cart` or a path/query such as
// `https://evil.example/?x=/cart` must never receive a token.
//
// All checks are pure functions over the URL string so they are unit
// testable without Angular's HttpClient.

import { environment } from '../../../environments/environment';

const AUTH_ENDPOINTS = new Set([
  'login',
  'register',
  'refresh',
  'forgot-password',
  'reset-password',
  'resend-confirmation-email',
  'confirm-email',
  'logout',
  'logout-all',
]);

export function trustedApiOrigin(): string {
  return environment.apiOrigin;
}

/** Path prefix of the API, e.g. `/api/v1` for `https://host/api/v1`. */
export function apiBasePath(): string {
  try {
    return new URL(environment.apiUrl).pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function resolveUrl(url: string): URL | null {
  // Empty strings resolve to the base URL under `new URL()` and strings
  // with whitespace are not valid request URLs at all — reject both
  // instead of treating them as trusted.
  if (!url || /\s/.test(url)) return null;
  try {
    // Relative URLs (e.g. `/auth/login`) are resolved against the API base.
    // Absolute URLs keep their own origin, which is what we compare.
    return new URL(url, environment.apiUrl);
  } catch {
    return null;
  }
}

function trustedOrigin(): string {
  try {
    return new URL(environment.apiOrigin).origin;
  } catch {
    return '';
  }
}

/** True only when `url` targets the configured backend origin exactly. */
export function isTrustedApiUrl(url: string): boolean {
  const parsed = resolveUrl(url);
  if (!parsed) return false;
  return parsed.origin === trustedOrigin();
}

function pathnameOf(url: string): string | null {
  const parsed = resolveUrl(url);
  return parsed ? parsed.pathname : null;
}

/** True for trusted requests to `/api/v1/auth/<endpoint>` (see AUTH_ENDPOINTS). */
export function isAuthEndpointUrl(url: string): boolean {
  if (!isTrustedApiUrl(url)) return false;
  const pathname = pathnameOf(url);
  if (!pathname) return false;
  const prefix = `${apiBasePath()}/auth/`;
  if (!pathname.startsWith(prefix)) return false;
  const segment = pathname.slice(prefix.length).split('/')[0];
  return AUTH_ENDPOINTS.has(segment);
}

/** True for trusted requests to `/api/v1/cart` or anything under it. */
export function isCartUrl(url: string): boolean {
  if (!isTrustedApiUrl(url)) return false;
  const pathname = pathnameOf(url);
  if (!pathname) return false;
  const base = `${apiBasePath()}/cart`;
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** True for trusted `POST /api/v1/cart/session` — the endpoint that issues a guest token. */
export function isCartSessionUrl(url: string): boolean {
  if (!isTrustedApiUrl(url)) return false;
  return pathnameOf(url) === `${apiBasePath()}/cart/session`;
}

/**
 * True for trusted `POST /api/v1/cart/{cartId}/claim`.
 * Per Swagger, claim requires BOTH the JWT and the guest cart token.
 */
export function isCartClaimUrl(url: string): boolean {
  if (!isTrustedApiUrl(url)) return false;
  const pathname = pathnameOf(url);
  if (!pathname) return false;
  const base = apiBasePath().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${base}/cart/[^/]+/claim$`).test(pathname);
}
