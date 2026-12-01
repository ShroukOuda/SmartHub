# Backend proposal: HttpOnly refresh cookies + CSRF

> **Proposal only.** Nothing in this document changes the backend.
> It describes the backend work that would let the frontend move refresh
> tokens out of `localStorage` (Phase 1's biggest remaining limitation).
> The frontend in Phase 1 deliberately does **not** implement any of this
> unilaterally — a cookie flow only works when the backend supports it and
> the integration is verified end to end.

## Problem

Phase 1 keeps the existing Bearer flow: the access token and the refresh
token live in `localStorage`. Any script running in the page origin (for
example via a compromised dependency) can read both tokens and reuse them
elsewhere. The access token is short-lived, but the refresh token is the
real prize — stealing it gives a long-lived session.

Moving the access token to `sessionStorage` would not fix this (same
origin, same XSS exposure, plus the session would die on tab close).
The fix is to stop storing the refresh token in JavaScript-reachable
storage at all.

## Proposed design

### 1. Refresh token as an HttpOnly cookie

- On `POST /auth/login` (and on refresh), the backend sets the refresh
  token in a cookie:
  - `HttpOnly` — not readable from JavaScript.
  - `Secure` — sent only over HTTPS.
  - `SameSite=Lax` (or `Strict` if the app never needs cross-site
    navigation to the API) — limits cross-site sending.
  - `Path=/api/v1/auth` — the cookie is only sent to auth endpoints,
    not to every API call.
  - Short-ish lifetime with **rotation**: every refresh issues a new
    refresh token and invalidates the previous one. Reuse of an already
    rotated token must invalidate the whole token family (reuse detection).
- The access token can stay a short-lived Bearer token returned in the
  JSON body for now (it is still JS-readable, but its blast radius is
  minutes, not days). A later step could move the access token to a
  cookie too, but that is not required to remove the refresh token from
  `localStorage`.
- `POST /auth/refresh` then needs **no body**: the browser sends the
  cookie automatically. The frontend's `refresh()` would stop sending
  the token as a JSON string (the current Swagger contract,
  `requestBody: {type: string}`, would change — version or coordinate
  the change).
- `POST /auth/logout` and `POST /auth/logout-all` must **clear the
  cookie** (`Set-Cookie` with an expired date) and revoke the token
  server-side. Today logout is local-only unless the backend revokes.

### 2. CORS with credentials

The frontend must send cookies cross-origin, so the backend must:

- Set `Access-Control-Allow-Credentials: true`.
- Set `Access-Control-Allow-Origin` to the **exact** frontend origin
  (e.g. `http://localhost:4200` in dev, the production origin in prod).
  Never `*` — browsers reject `*` with credentials.
- The frontend must set `withCredentials: true` on auth requests
  (currently no request in the app sets it) and the interceptor must
  only attach the Bearer access token to the trusted origin, as today.

Current state (observed live 2026-11-30): a preflight to
`/auth/login` from `http://localhost:4200` returns
`Access-Control-Allow-Origin: http://localhost:4200` with **no**
`Access-Control-Allow-Credentials`. Cookie auth is impossible until
this changes. No `Set-Cookie` and no cookie security scheme exist in
the Swagger spec today.

### 3. CSRF protection

Cookies are sent automatically by the browser, so a cross-site request
forgery becomes possible once the refresh cookie exists. The backend
must add CSRF protection for cookie-authenticated state-changing
endpoints, for example:

- A `SameSite=Lax` cookie already blocks most cross-site POSTs, but
  it is not sufficient on its own (top-level navigations and
  same-site subdomains are still in scope).
- Issue a CSRF token (double-submit cookie, or a token the frontend
  reads from a non-HttpOnly cookie / endpoint) and require it as a
  header on `POST /auth/refresh`, `/auth/logout`, and any other
  cookie-authenticated writes. Angular's `HttpClientXsrfModule` can
  send the token automatically if the cookie/header names match.
- Keep the existing Bearer access token for API calls: CSRF only
  matters for requests the browser authenticates by cookie.

### 4. Refresh rotation and revocation

- Store refresh tokens server-side (hashed), with user id, expiry,
  family id, and a revoked flag.
- On refresh: validate the presented token, rotate it, and return the
  new access token (+ new cookie). If a revoked/rotated token is
  presented again, revoke the whole family and force re-login — that
  is the signal that a token was stolen.
- `logout-all` must revoke all of the user's refresh tokens (all
  devices), not just the current one.

### 5. `/cart/{id}/claim` contract

- Claim currently requires **both** the JWT and the guest cart token
  (`security: [{Bearer: [], GuestCartToken: []}]` in Swagger). Keep
  that contract — it is the only thing stopping an anonymous caller
  from claiming someone else's cart.
- The guest token guidance in Swagger says: "Do not share or persist
  this token." The frontend still persists it in `localStorage` so a
  guest cart survives reloads. The backend should treat guest tokens
  as short-lived, single-purpose, and bound to the cart they were
  issued for; expiry (`ExpiresAt`) must be enforced server-side.

### 6. Consistent envelope casing

- Catalog endpoints observed live return camelCase
  (`{data, success, message, errors}`); the auth error observed live
  returns PascalCase (`{Details, StatusCode, Message, Data}`). The
  frontend now accepts both, but the backend should pick one casing
  and use it everywhere (camelCase is the current de-facto majority),
  and publish response schemas in Swagger — today Swagger has **no**
  response schemas at all, so the frontend cannot verify a contract
  from the spec.

## Frontend changes required after the backend ships this

1. `Auth.refresh()` — stop sending the refresh token in the body;
   call `POST /auth/refresh` with `withCredentials: true`.
2. `Auth.logout()` — call with `withCredentials: true`; stop deleting a
   refresh token from `localStorage` (there will not be one).
3. `ApiClient` — add `withCredentials: true` to auth requests only.
4. Storage keys `smarthub_refresh_token` /
   `smarthub_refresh_token_expires_at` can be deleted; the access
   token and user profile stay as they are.
5. Re-run the Phase 1 test suite and the manual login/refresh/logout
   checks; verify in the browser that no refresh token appears in
   `localStorage` or in any request body.

## What this proposal deliberately does not do

- It does not change the backend repo (no access was available, and
  Phase 1's brief forbids backend changes).
- It does not claim the frontend is secure once implemented — the
  access token remains JS-readable until a later phase, and XSS
  remains a risk for anything in the page. A Content Security Policy
  should be added alongside this work.
