# SmartHub — Phase 1 Security Hardening: Final Report

Branch: `security/phase-1-auth-hardening` (uncommitted, unpushed) ·
HEAD: `06f397b` · Date: 2026-11-30 · Angular 21 / TypeScript 5.9

## 1. Executive summary

Phase 1 hardened the auth lifecycle of the SmartHub Angular frontend
without changing the backend contract and without changing unrelated
features. The headline fixes: tokens are now attached only to the exact
configured backend origin (previously any URL containing a matching
substring received them); concurrent 401s now share a single refresh
instead of each firing its own; logout is idempotent and no longer
leaves the user apparently signed in when the backend call fails;
the guard validates the session instead of trusting the `localStorage`
user object; login now chains the guest-cart claim before navigating;
and the frontend accepts both the camelCase and PascalCase response
envelopes the backend actually returns (verified live).

**Tests: 108 / 108 pass. Build: passes** (hash `90edd72be7d03c3e`,
initial total 517.53 kB raw / 140.97 kB estimated transfer).

The app is **not** fully secure after Phase 1. The largest remaining
issue is unchanged by design: access and refresh tokens still live in
`localStorage` and are therefore exposed to XSS. Removing them requires
the backend work proposed in
`docs/backend-cookie-auth-proposal.md` (HttpOnly refresh cookie +
`AllowCredentials` CORS + CSRF). Nothing in this report claims the
project is secure merely because it compiles.

## 2. Original vulnerabilities (by severity)

### Critical

1. **JWT leaked to any origin.** The interceptor attached `Bearer` to
   every request except auth endpoints, using substring matching only;
   the guest token was attached the same way via `url.includes('/cart')`.
   A URL such as `https://smarthub.runasp.net.evil.example/...` or
   `https://evil.example/?x=smarthub.runasp.net` would have received a
   token.
2. **Refresh race.** Every concurrent 401 called `auth.refresh()`
   independently — N parallel 401s meant N refresh requests, each
   overwriting the tokens, with no coordination.
3. **DTO / envelope casing mismatch (blocker).** The frontend expected
   PascalCase `Data` / `Success`, but catalog endpoints observed live
   return camelCase `{data, success, message, errors}` — `unwrap()`
   returned `undefined` on that shape. The auth login error observed
   live returns a third shape, PascalCase
   `{Details, StatusCode, Message, Data}`.
4. **Tokens in `localStorage`, expiry never used.** Access + refresh
   tokens were stored in `localStorage`; `AccessTokenExpiresAt` /
   `RefreshTokenExpiresAt` were defined in the DTOs and never read.

### High

5. **Guard trusted the `localStorage` user object.** `isLoggedIn()` was
   `currentUser() !== null`, restored by `JSON.parse(localStorage)`,
   with no token or expiry validation and no boot validation.
6. **Logout not idempotent; backend failure invisible.** Logout was
   fire-and-forget with the error swallowed; a backend failure was
   indistinguishable from success.
7. **No return URL.** The guard dropped the requested URL and login
   always went to `/` — safe from open redirect only because no
   redirect parameter existed.
8. **Guest token / auth token confusion; inconsistent cleanup.**
   `Cart.clear()` and logout did not clear the cart id/token;
   `ExpiresAt` was never checked. The guest token was sent to cart
   URLs even when authenticated, and claim (which per Swagger needs
   **both** tokens) only ever sent one.
9. **Login → claim race.** Claim was fire-and-forget and login
   navigated to `/` immediately, so a claim could be lost.

### Medium

10. **No cookie / CSRF / CORS-credentials support.** A live CORS
    preflight to `/auth/login` from `http://localhost:4200` returned
    `Access-Control-Allow-Origin: http://localhost:4200` with **no**
    `Access-Control-Allow-Credentials` — HttpOnly cookie refresh is
    not implementable frontend-only.
11. **`ApiClient.toApiError()` read only PascalCase**
    (`Message` / `Errors`) while catalog errors are camelCase.
12. **PII to a third party.** Avatar URLs are built via DiceBear with
    the user's full name / email as the seed.
13. **Client-controlled `UserId` in wishlist.** `Wishlist.add()` sends
    a client `UserId` in the body.
14. **Retry could send `Bearer null` / `Bearer undefined`.**

### Low

15. Contact form logs name / email / message with `console.log`.
16. `isAdmin` is computed but no guard uses it.
17. No Content Security Policy observed live (backend does send
    `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
    `X-XSS-Protection: 1; mode=block`).
18. **No test infrastructure at all:** no `test` script, no
    Jasmine / Karma / Jest / Vitest, no `test` architect in
    `angular.json`, `tsconfig.json` referenced a non-existent
    `tsconfig.spec.json`; the 54 existing `*.spec.ts` files were
    scaffold stubs, several of them broken.

Already good and preserved: functional interceptor, strict TypeScript,
Signals, no `any` in the auth path, no direct `HttpClient` outside
`ApiClient`, refresh excluded from 401-retry (no recursion), retry
exactly once, logout cleared local state even on backend failure.

## 3. Files created

| File | Purpose |
|---|---|
| `src/app/core/security/trusted-origin.ts` | Pure origin / auth-endpoint / cart-URL helpers (`new URL()` origin comparison) |
| `src/app/core/security/return-url.ts` | `isSafeReturnUrl()` / `getSafeReturnUrl()` |
| `src/app/core/security/normalize-auth-result.ts` | Case-tolerant `normalizeAuthResult()`; never logs the payload |
| `src/app/core/security/trusted-origin.spec.ts` | 9 specs |
| `src/app/core/security/return-url.spec.ts` | 5 specs |
| `src/app/core/security/normalize-auth-result.spec.ts` | 4 specs |
| `src/app/core/interceptors/auth.interceptor.spec.ts` | 13 specs |
| `src/app/core/services/auth.spec.ts` | 10 specs |
| `src/app/core/services/api-client.spec.ts` | 6 specs |
| `src/app/features/cart/services/cart.spec.ts` | 5 specs |
| `karma.conf.js` | Karma + Jasmine config, `ChromeHeadlessNoSandbox` launcher |
| `tsconfig.spec.json` | Spec TypeScript config |
| `docs/backend-cookie-auth-proposal.md` | Backend proposal (proposal only) |
| `docs/phase-1-security-report.md` | This report |

`src/app/core/guards/auth-guard.spec.ts` is a rewrite of a pre-existing
file, not a new file (3 specs).

## 4. Files modified

| File | Change |
|---|---|
| `src/app/core/services/auth.ts` | Expiry storage + getters, `hasValidSession()`, validated `loadUser()`, normalizing `applyAuthResult()`, single-flight `refreshShared()`, idempotent `logout()`, expiry keys cleared in `clearSession()` |
| `src/app/core/interceptors/auth.interceptor.ts` | Trusted-origin-only token attachment, guest token only on trusted cart URLs, both tokens on claim, `AUTH_RETRY` context token, retry-once after shared refresh |
| `src/app/core/services/api-client.ts` | Case-tolerant envelope unwrap + error mapping; `toApiError()` returns an already-normalized `ApiError` unchanged (found by a test) |
| `src/app/core/guards/auth-guard.ts` | `(route, state)` signature, `hasValidSession()` gate, stale-session clear, validated `returnUrl` |
| `src/app/features/user/pages/login-page/login-page.ts` | Login chains `cart.claim()` before navigating; navigates by validated `returnUrl`, default `/` |
| `src/app/features/cart/services/cart.ts` | Guest expiry storage + `isGuestSessionExpired()`, `claim(): Observable<void>` (swallows errors), `clear()` removes id/token/expiry, stale sessions dropped in `ensureSession()` |
| `angular.json` | `test` architect (`@angular-devkit/build-angular:karma`, `include: ["**/*.spec.ts"]`) |
| `package.json` | `test` script + Karma/Jasmine dev deps |
| `package-lock.json` | Regenerated for the new dev deps |
| `README.md` | Security section (architecture, lifecycles, limitations, test instructions) |
| 23 pre-existing `*.spec.ts` files | Minimal TestBed fixes only (see §7): `provideRouter([])` + `provideHttpClient()` / `provideHttpClientTesting()`, and required `@Input` values in 4 of them |
| `src/app/shared/directives/highlight-card.spec.ts`, `shadow-card.spec.ts` | Pass a real `ElementRef` (they previously called the constructor with no argument) |

No backend files were touched; no DB migrations were run.

## 5. Explanation of each change

- **`trusted-origin.ts`** — `isTrustedApiUrl()` resolves the URL with
  `new URL(url, environment.apiUrl)` and compares `origin` exactly to
  `environment.apiOrigin`. Empty strings and strings containing
  whitespace are rejected (they resolve to the base URL under
  `new URL()` — a test caught this). `isAuthEndpointUrl()` matches
  only `/api/v1/auth/<segment>` for a fixed endpoint set.
  `isCartClaimUrl()` matches `^<base>/cart/[^/]+/claim$`.
- **`return-url.ts`** — a return URL must start with a single `/` and
  must not contain `//`, `/\`, any `\`, `://`, CR/LF, or be
  `/user/login` itself; anything else yields `null` and the caller
  falls back to `/`.
- **`normalize-auth-result.ts`** — accepts PascalCase or camelCase keys
  for user id, full name, phone, email, both tokens, both expiries and
  roles; returns a canonical PascalCase `AuthResultDTO`, or `null` if
  access token, refresh token, user id or email is missing/empty.
- **`auth.ts`** — new storage keys
  `smarthub_access_token_expires_at` /
  `smarthub_refresh_token_expires_at`; `isAccessTokenExpired()` /
  `isRefreshTokenExpired()` (unknown expiry never blocks);
  `hasValidSession()` = user + both tokens + refresh not
  known-expired (a UI gate only; the backend remains the authority);
  `loadUser()` validates the parsed user has a string `id` and `email`;
  `applyAuthResult(unknown)` normalizes first and throws
  `Error('Invalid authentication response.')` without storing a
  partial session; `refresh()` delegates to `refreshShared()` — one
  in-flight `Observable<boolean>` with `shareReplay(1)`, cleared in
  `finalize`, no token / expired refresh → `clearSession()` +
  `of(false)`, failure → `clearSession()` + `of(false)`, never throws
  or retries itself; `logout()` is idempotent via a `logoutInFlight`
  flag, captures the token, clears the session and navigates to `/`
  immediately, then posts to the backend best-effort. Public API
  otherwise preserved.
- **`auth.interceptor.ts`** — tokens are read only when
  `isTrustedApiUrl(req.url)`. JWT: trusted only, not on auth
  endpoints, not over an explicitly set `Authorization` header. Guest
  token: trusted cart URLs only, never on `/cart/session`; on claim
  URLs it is attached even when authenticated (both tokens, per
  Swagger); on other cart URLs only when anonymous and no existing
  `X-Cart-Token`. 401 handling: only when trusted, non-auth, not
  already `AUTH_RETRY`, and a refresh token exists; waits on
  `auth.refreshShared()`, on success retries with the new token
  (preserving the guest header on claim), on failure re-throws the
  original error exactly once.
- **`api-client.ts`** — `unwrap()` accepts `Success`/`success`,
  `Data`/`data`, `Message`/`message`, `Errors`/`errors`, and falls
  back to the raw body when there is no `Data`/`data`; `toApiError()`
  accepts `Message`/`message`, `StatusCode`/`statusCode`,
  `Errors`/`errors`; status 0 → "Cannot reach the server. Check your
  connection."; an `ApiError` produced by `unwrap()` is returned
  unchanged instead of being re-wrapped (which dropped `errors`).
- **`auth-guard.ts`** — returns `true` only for a valid session;
  otherwise clears the session and returns a `UrlTree` to
  `/user/login` with the validated `returnUrl` query param when present.
- **`login-page.ts`** — login is chained with
  `switchMap(() => this.cart.claim())` before navigating (claim errors
  are swallowed inside `Cart.claim()`, so a failed claim never blocks
  sign-in); navigation uses the validated `returnUrl`, default `/`;
  the `registered` info message is preserved.
- **`cart.ts`** — new key `smarthub_cart_token_expires_at`;
  `claim(): Observable<void>` (`of(void 0)` with no cart id, otherwise
  POST with `map` + `catchError(() => of(void 0))`); `clear()` also
  removes cart id, guest token and expiry keys; `ensureSession()`
  returns early only if cart id + guest token + not expired, otherwise
  drops the stale session and creates a fresh one, storing
  `ExpiresAt`/`expiresAt` case-tolerantly. Other cart logic
  (`addItem`/`removeItem`/`updateQuantity`, `reconcileIds`, `sync`)
  deliberately unchanged.
- **Test infrastructure** — Karma 6.4.4 + Jasmine 5, `karma.conf.js`
  (see §7 for the two configuration traps that were fixed), `ng test`
  script, `tsconfig.spec.json`, `test` architect in `angular.json`.
  The `src/test.ts` entry file was removed: the modern builder
  discovers specs from `angular.json` `include` and initializes the
  test environment itself.

## 6. Security improvements

- Tokens can no longer leak to a look-alike origin or via a hostname
  hidden in a path/query — the critical origin-confusion bug is closed
  in the interceptor, with unit tests for evil subdomains, ports,
  schemes and hostname-in-query cases.
- Refresh storms are gone: any number of simultaneous 401s produce
  exactly one `POST /auth/refresh`, and each failed request is retried
  at most once, with the new token.
- Logout can no longer be double-submitted and no longer leaves the
  user apparently signed in after a backend failure.
- The guard no longer trusts an arbitrary JSON blob in `localStorage`;
  a tampered or stale session is cleared before redirecting.
- Login can no longer be used as an open-redirect hop
  (`returnUrl` validation), and the login flow can no longer lose a
  guest cart through the claim race.
- Guest tokens are scoped to trusted cart URLs, never sent to the
  session endpoint, and expired guest sessions are dropped instead of
  reused.
- The frontend no longer fails silently on the backend's camelCase
  envelope, and no longer discards validation `Errors` from
  `Success: false` responses.
- Every one of these behaviours is now covered by a test, so a future
  change that reintroduces substring token matching or a second
  refresh call fails the suite.

## 7. Tests added and results

**Result: `npm test` — 108 specs, 108 passed, 0 failed
(exit 0), Chrome Headless 141.0.0.0, 2026-11-30.**

New Phase 1 specs (55):

| File | Specs | Covers |
|---|---|---|
| `trusted-origin.spec.ts` | 9 | Trusted origin accept/reject, evil subdomain, hostname in path/query, port/scheme, invalid URLs, auth-endpoint and cart/session/claim helpers |
| `return-url.spec.ts` | 5 | Safe relative paths accepted; absolute, protocol-relative, `javascript:`, backslash, CR/LF, `/user/login`, empty/null rejected |
| `normalize-auth-result.spec.ts` | 4 | PascalCase and camelCase normalize identically; null when token/userId/email missing; missing roles default `[]` |
| `auth.interceptor.spec.ts` | 13 | JWT on trusted, no JWT external, no leak via malicious URLs, different port, no JWT on auth endpoints, preserves explicit `Authorization`, guest token only when anonymous, no guest token external, both tokens on claim, retry-once after refresh with new token, one refresh for two simultaneous 401s, failed refresh clears session with no retry, refresh endpoint does not recurse |
| `auth.spec.ts` | 10 | Login stores tokens/expiry/user for camelCase and PascalCase payloads, token-less payload errors and stores nothing, concurrent `refreshShared()` = one POST, no token → false with no request, expired refresh token → false with no request and session cleared, failed refresh clears session, logout clears immediately with exactly one backend POST and a second logout ignored, logout still clears on backend 500, `hasValidSession()` false after refresh expiry passes |
| `api-client.spec.ts` | 6 | camelCase and PascalCase unwrap, `Success: false` throws preserving validation errors, PascalCase auth error `{Message, StatusCode}`, camelCase error message, network failure → status 0, error messages contain no tokens |
| `auth-guard.spec.ts` | 3 | Valid session → true; invalid → `clearSession()` + `createUrlTree(['/user/login'], {queryParams: {returnUrl: '/checkout'}})`; unsafe URL → no `returnUrl` |
| `cart.spec.ts` | 5 | `claim()` no-op without cart id, claim sends both `Authorization` and `X-Cart-Token`, claim swallows backend 500, `isGuestSessionExpired()` honours stored expiry, `clear()` removes cart id/token/expiry |

Pre-existing specs (53) also run and pass. Getting them to run
required minimal TestBed-only fixes, because the suite had never
been run before:

- 23 scaffold component specs failed with `NG0201: No provider
  found for ActivatedRoute` (their templates use `RouterLink`) — fixed
  by adding `provideRouter([])` + `provideHttpClient()` /
  `provideHttpClientTesting()` to their `TestBed` configuration.
  No component code was changed for these.
- 4 of them also needed a required `@Input` set before
  `detectChanges()` (`OrderReview.shipping`, `CartItem.item`,
  `ProductCard.product`, `OrderConfirmation.order`).
- `HighlightCard` / `ShadowCard` specs called their constructors with
  no argument although the constructor requires an `ElementRef` —
  fixed by passing `new ElementRef(document.createElement('div'))`.

Two test-infrastructure traps were found and fixed while making the
suite run at all:

1. The bundled Chromium in this environment
   (`/opt/meta-chromium/chrome`) refuses to start for Karma
   (`Hatch WebGL domain policy is required for browser startup`) and
   no other browser exists in the VM. Chrome for Testing
   141.0.7390.54 was downloaded into `~/workspace/.cache/` (the first
   attempt failed because `/tmp` is a 512 MB tmpfs that filled up
   during unzip — the binary now lives under `~/workspace/.cache/`,
   not in the repo). `karma.conf.js` uses it only when it exists;
   on a normal dev machine, system Chrome on `PATH` is used.
2. Karma reported `Executed 0 of 0` until two things were fixed:
   `karma.conf.js` was missing the `@angular-devkit/build-angular`
   framework/plugin (without it the browser never requests the test
   bundle), and `angular.json` needed an explicit
   `include: ["**/*.spec.ts"]` (the esbuild-based Karma path defaults
   `include` to `[]`). `src/test.ts` with `require.context()` also
   loaded nothing under the esbuild builder and was removed.

Two real bugs were caught by the new tests and fixed in the same
pass: `ApiClient.toApiError()` re-wrapping an `ApiError` from
`unwrap()` and dropping its `errors`, and `isTrustedApiUrl()`
accepting `''` and whitespace strings (which `new URL()` resolves
to the base URL).

## 8. Build results

`npm run build` — **passes** (exit 0), 2026-11-30,
hash `90edd72be7d03c3e`, initial total **517.53 kB raw /
140.97 kB estimated transfer** (`main` 470.23 kB / 126.00 kB).
Build success is compilation only and is not presented as proof of
security.

`npm ci` installed 988 packages (37 s); Karma/Jasmine dev deps were
added after that (7 packages).

## 9. Remaining vulnerabilities / limitations

- **Tokens in `localStorage` (Critical, unchanged by design).**
  Exposed to XSS. Needs the backend proposal in §10.
- **Guest token persisted against Swagger guidance** ("Do not share
  or persist this token"). The frontend still persists it so a guest
  cart survives reloads; the backend should treat guest tokens as
  short-lived and single-purpose.
- **Auth success shape unverified live.** No test credentials were
  used; the login success payload was never observed. Parsing is
  case-tolerant, but confirm it against a real login.
- **No Content Security Policy** from the backend.
- **PII leaves the page:** DiceBear avatar seeds (name/email);
  contact-form `console.log` of name/email/message.
- **Client-controlled `UserId` in wishlist** (`AddWishlistDTO.userId`
  is nullable in Swagger). Left in place — removing it risked
  breaking the backend contract; the backend must validate/ignore it.
- **`isAdmin` unused** by any guard; no admin area.
- The refresh-token expiry is only known when the backend sends
  `RefreshTokenExpiresAt`; when it does not, expiry gating cannot
  apply and the backend remains the sole authority.
- The Chrome-for-Testing binary used to run the suite here lives in
  `~/workspace/.cache/`, outside the repo; a fresh clone on a machine
  without Chrome will need Chrome installed (see README).

## 10. Backend changes required

None were made (no backend repo access; Phase 1's brief forbids it).
Required / proposed backend work is detailed in
`docs/backend-cookie-auth-proposal.md`:

1. **HttpOnly `Secure` `SameSite` refresh cookie** (path-scoped to
   `/api/v1/auth`), with rotation + reuse detection; `refresh`
   becomes a no-body call; `logout` / `logout-all` clear the cookie
   and revoke server-side.
2. **CORS `AllowCredentials: true`** with the exact frontend origin
   (never `*`). Currently missing — cookie auth is impossible until
   this changes.
3. **CSRF protection** for cookie-authenticated writes (double-submit
   token or equivalent; Angular's XSRF support can send it).
4. **Refresh-token storage, rotation and revocation** server-side;
   `logout-all` revokes all devices.
5. **Keep the claim contract** — `POST /cart/{id}/claim` requires
   both JWT and guest token; enforce guest-token expiry server-side.
6. **One envelope casing everywhere** (camelCase is the de-facto
   majority) and publish response schemas in Swagger (currently none
   exist).

Frontend follow-ups once the backend ships it: `refresh()` stops
sending the token in the body, `withCredentials: true` on auth
requests, delete the refresh-token `localStorage` keys, re-run the
suite and the manual checks in §11.

## 11. Manual testing instructions

Prerequisites: `npm install`, then `npm start` (or `ng serve`) and a
test account on the live backend.

1. **Login (happy path).** Sign in with a valid account. In DevTools →
   Application → Local Storage, confirm `smarthub_access_token`,
   `smarthub_refresh_token`, `smarthub_auth_user` and both
   `*_expires_at` keys exist. Confirm you land on `/` (or the
   `returnUrl` you came from).
2. **Guest cart → claim.** As a guest, add a product to the cart,
   then sign in. Confirm the cart still contains the item (claim ran
   before navigation) and that no duplicate cart is created.
3. **Protected route.** While signed out, open `/checkout` directly.
   Confirm you are sent to `/user/login?returnUrl=%2Fcheckout` and
   that signing in returns you to `/checkout`.
4. **Open-redirect check.** Open
   `/user/login?returnUrl=https://evil.example/phish` and sign in.
   Confirm you land on `/`, not on the external site. Repeat with
   `returnUrl=//evil.example`.
5. **Refresh.** With a valid session, wait for (or force) a 401 —
   e.g. by deleting only `smarthub_access_token` in DevTools and
   reloading a protected page. Confirm the page loads (one refresh
   happened), the Network tab shows exactly one
   `POST /auth/refresh`, and the new tokens are stored.
6. **Expired refresh.** Set `smarthub_refresh_token_expires_at` to a
   past timestamp and reload a protected page. Confirm you are sent
   to login and no `POST /auth/refresh` is made.
7. **Logout.** Sign out. Confirm local storage is cleared, you are on
   `/`, and exactly one `POST /auth/logout` appears in the Network
   tab. Clicking logout twice must not send a second request.
8. **No token leakage.** In the Network tab, confirm no request to a
   non-`smarthub.runasp.net` origin carries an `Authorization` or
   `X-Cart-Token` header (the DiceBear avatar request must not).
9. **Failed login.** Sign in with a wrong password. Confirm the
   "Invalid email or password." message appears and no tokens are
   stored.
10. **Automated suite.** `npm test` must report `108 SUCCESS`
    (Chrome Headless). `npm run build` must exit 0.

## 12. Recommended Git commit message

```
security(phase-1): harden auth lifecycle (trusted origin, single-flight refresh, idempotent logout)

- Attach JWT/guest token only to the exact configured API origin
  (new URL() origin comparison, no substring matching)
- Single-flight refresh (shareReplay) with retry-once and AUTH_RETRY
  guard; failed refresh clears the session
- Idempotent logout: clear local session and navigate immediately,
  backend call best-effort
- Expiry-aware sessions, validated loadUser, case-tolerant auth
  result normalization (no partial sessions stored)
- Guard validates the session and preserves a validated returnUrl
  (no open redirect)
- Login chains guest-cart claim (Bearer + X-Cart-Token) before
  navigating; guest sessions honour ExpiresAt and are fully cleared
- ApiClient accepts camelCase and PascalCase envelopes/errors
- Karma + Jasmine test infrastructure; 55 new Phase 1 specs,
  108 specs passing; pre-existing scaffold specs repaired
  (Router/HttpClient TestBed providers, required @Inputs)
- README security section + docs/backend-cookie-auth-proposal.md

Tokens remain in localStorage (XSS exposure) until the backend
adopts the HttpOnly refresh-cookie proposal; see the proposal doc.
```

---

*Nothing has been committed or pushed. The work lives on branch
`security/phase-1-auth-hardening` in `~/workspace/smarthub-analysis`
(a local clone of `ShroukOuda/SmartHub`). Committing and opening a
pull request need your go-ahead.*

---

# Phase 1b (delta) - 2026-12-01

Branch: `security/phase-1b-delta` (local, from `main` fa5e0a4). Baseline before changes: 108/108 tests passed, build passed (re-run on 2026-12-01, Chrome 157). After: **124/124 tests pass, build passes** (hash 3aaa9c78f5c80b11, initial total 523.62 kB raw / 142.75 kB transfer).

## Implemented in 1b
| # | Severity | Change |
|---|---|---|
| 3 | Medium | `Auth.isLoggedIn` now requires the user object AND both tokens (UI header, wishlist check). |
| 4 | Medium | Refresh failure only ends the session when the backend rejects the token (400/401/403/404). Network error, 429, 5xx keep the session. |
| 5 | Medium | `storage` event listener keeps tabs in sync (logout/login/refresh in another tab). |
| 6 | Medium | `Auth.sessionEnded$` + app initializer clears cart id, guest token and cached items when a signed-in session ends. |
| 7 | Medium | `safe-error.ts`: fixed safe messages for 401/403/404/429/5xx/network; 400/409 keep a plain backend sentence unless it looks like a stack trace or JWT. `ApiError.retryAfterSeconds` from `Retry-After`. |
| 8 | Medium | 401 on an authenticated request with no refresh token (or a rejected refresh) calls `Auth.expireSession()`: clears state and redirects to login with a validated `returnUrl` only from protected pages. |
| 9 | Medium | DiceBear removed; the user menu renders initials locally. No name/email leaves the page. |
| 11 | Medium | App initializer renews an already-expired access token at startup (5 s cap, never blocks on failure). There is no backend "me" endpoint, so full server-side validation at boot is not possible. |
| 12 | Low | Contact form no longer logs name/email/message. |
| 2 | High | CSP `<meta>` in `index.html` (script/style/font/img/connect/object/base/form). Critical-CSS inlining turned off in the production build (`inlineCritical: false`) because its inline `onload` handler would be blocked by the CSP. Headless Chrome loaded the built app under the CSP and rendered the shell; not tested against live API, fonts or images in a real browser session. `frame-ancestors` is ignored in `<meta>`: send it as a header from the host. |

New/updated specs: `safe-error.spec.ts` (3), `app.config.spec.ts` (2), `auth.spec.ts` (+7), `auth.interceptor.spec.ts` (+3), `api-client.spec.ts` (+1, one expectation updated for the 404 message).

## Still open (needs backend or decisions)
- **High: tokens in localStorage.** Needs backend HttpOnly refresh cookie, CORS `AllowCredentials` (Program.cs CORS policy has AllowAnyMethod/AnyHeader and no AllowCredentials), CSRF. Unchanged.
- **High (backend): wishlist IDOR.** `AddWishlistDTO.UserId` is taken from the request body by `WishlistService.AddToWishlistAsync`; the controller does not override it from the JWT. A signed-in user can add items to another user's wishlist by sending a different UserId. The frontend must keep sending the field until the backend derives it from the token. Same pattern should be checked in other DTOs that carry `UserId` (addresses, orders, returns, notifications).
- **Medium (backend): no Allow-Credentials and refresh tokens in JSON bodies**, so refresh-token rotation/reuse detection is not visible from the frontend.
- **Low:** guest token still persisted; login success payload not verified against a real login; `isAdmin` unused; CSP depends on the host also sending headers for `frame-ancestors`.
- Backend observations (read only, ECommerce repo): invalid refresh token returns 400 (BadRequestException) and missing user 404; `UnauthorizedAccessException` maps to 403; 5xx returns a generic message outside Development (stack trace only in Development, so make sure production runs with `ASPNETCORE_ENVIRONMENT != Development`); rate limit returns 429 without a Retry-After header.

## Manual checks (in addition to section 11 above)
1. Sign in, then in another tab clear `smarthub_*` keys: the first tab should show signed out and an empty cart.
2. DevTools Network > Offline, force a 401: you stay signed in (no logout), request fails with the network message.
3. Header shows initials, no request to api.dicebear.com.
4. DevTools console: no CSP violation messages on home, product, cart, login, checkout.
