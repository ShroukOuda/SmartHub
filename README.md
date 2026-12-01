# SmartHub 🛒

A modern e-commerce web application built with Angular 21, featuring a clean architecture and responsive design.

![Angular](https://img.shields.io/badge/Angular-21-red?logo=angular)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.1-38B2AC?logo=tailwind-css)

## ✨ Features

- 🏠 **Home Page** - Hero banner, featured products, categories showcase, and brand highlights
- 📦 **Product Catalog** - Browse products with filtering, sorting, and search functionality
- 🔍 **Product Details** - Detailed product view with images, reviews, and related products
- 🛒 **Shopping Cart** - Add/remove items, update quantities, persistent cart storage
- 💳 **Checkout** - Multi-step checkout with shipping form, payment, and order review
- 👤 **User Authentication** - Login, registration, and profile management
- 🌙 **Theme Support** - Light/dark mode toggle
- 📱 **Responsive Design** - Mobile-first approach with Tailwind CSS
- 🔔 **Notifications** - Toast notifications for user feedback

## 🏗️ Project Structure

```
src/app/
├── core/                  # Core functionality
│   ├── guards/           # Route guards (auth, cart)
│   ├── models/           # Shared interfaces
│   └── services/         # Global services (auth, theme, notification)
├── features/             # Feature modules
│   ├── home/            # Landing page
│   ├── products/        # Product listing & details
│   ├── cart/            # Shopping cart
│   ├── checkout/        # Checkout flow
│   ├── user/            # User authentication
│   ├── contact/         # Contact page
│   ├── about/           # About page
│   └── static/          # Static pages (FAQ, Privacy, Terms, etc.)
├── layouts/              # Layout components
│   ├── header/          # Navigation header
│   └── footer/          # Site footer
└── shared/               # Shared resources
    ├── components/      # Reusable components
    ├── directives/      # Custom directives
    └── pipes/           # Custom pipes
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ 
- npm 10+

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/ShroukOuda/SmartHub.git
   cd SmartHub
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```

4. Open your browser and navigate to `http://localhost:4200`

## 📜 Available Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start development server |
| `npm run build` | Build for production |
| `npm run watch` | Build in watch mode |

## 🛠️ Tech Stack

- **Framework:** Angular 21 (Standalone Components)
- **State Management:** Angular Signals
- **Styling:** Tailwind CSS 4
- **Icons:** Lucide Angular
- **Language:** TypeScript 5.9
- **Build Tool:** Angular CLI

## 🔑 Key Features Implementation

### Lazy Loading
All feature modules are lazy-loaded for optimal performance:
```typescript
{
  path: 'products',
  loadChildren: () => import('./features/products/routes').then(m => m.PRODUCTS_ROUTES)
}
```

### Reactive State with Signals
Modern state management using Angular Signals:
```typescript
private _items = signal<ICartItem[]>([]);
readonly items = this._items.asReadonly();
readonly itemCount = computed(() => this._items().reduce((s, i) => s + i.quantity, 0));
```

### Persistent Storage
Cart and authentication state persisted to localStorage for seamless user experience.

## 📁 Feature Modules

| Module | Description |
|--------|-------------|
| **Home** | Landing page with hero, featured products, categories |
| **Products** | Product listing, filtering, sorting, and detail pages |
| **Cart** | Shopping cart management with quantity controls |
| **Checkout** | Multi-step checkout (shipping → payment → review → confirmation) |
| **User** | Authentication (login/register) and profile management |
| **Contact** | Contact form |
| **Static** | FAQ, Shipping, Returns, Privacy Policy, Terms of Service |

## 🎨 Styling

The project uses Tailwind CSS 4 with a custom configuration for consistent theming:
- Responsive breakpoints
- Dark mode support
- Custom color palette

## 📄 License

This project is private and for educational purposes.

---

Built with ❤️ using Angular

## Architecture & API integration

The app is a standalone-components Angular app (no NgModules) organized as:

- `src/app/core` — app-wide building blocks: `ApiClient` (unwraps the API's `{ Success, Message, Data }` envelope), the `authInterceptor` (JWT attach, guest-cart `X-Cart-Token` header, one-shot refresh on 401), `Auth`, guards, models and DTO mappers.
- `src/app/features/<area>` — one folder per feature (home, products, cart, checkout, user, contact, about, static), each with `pages/`, `components/`, `services/`, `models/` and its own lazy-loaded `routes.ts`.
- `src/app/shared` — reusable components (product card, star rating, search bar, not-found), pipes and directives.
- `src/app/layouts` — header and footer.

Every component keeps its template and styles in separate `.html` / `.css` files.

### Talking to the API

All data comes from the deployed ECommerce API (`https://smarthub.runasp.net/api/v1`, see `src/environments/`):

- **Catalog**: products list (server-side search / category / brand / price filters, sorting, pagination), product details, similar products, categories, brands and the homepage endpoint.
- **Auth**: register (with email confirmation) and login against JWT access + refresh tokens; the interceptor refreshes once on 401.
- **Cart**: guest cart sessions via `POST /cart/session` + `X-Cart-Token` header; local-first UI with background sync, claimed into the account on login.
- **Orders / checkout**: shipping address is saved, then the order is created from the server cart. Checkout requires sign-in.
- **Wishlist & reviews**: wishlist add/remove/list; product reviews are read from the API.
- Loading skeletons, retry-on-error and empty states cover the case where the API is unavailable.

To run against a local backend, edit `apiUrl` / `apiOrigin` in `src/environments/environment.ts` and add the origin to the API's CORS settings.

## 🔒 Security (Phase 1 — auth hardening)

Phase 1 hardened the auth lifecycle without changing the backend contract.
It does **not** make the app fully secure — see the limitations below.

### Authentication architecture

- Login (`POST /auth/login`) returns an access token, a refresh token and
  the user. `Auth.applyAuthResult()` normalizes the response first
  (PascalCase **or** camelCase keys) and refuses to store a partial session:
  if the access token, refresh token, user id or email is missing, login
  fails with `Invalid authentication response.` and nothing is stored.
- The API is inconsistent about envelope casing: catalog endpoints observed
  live return camelCase `{data, success, message, errors}`, while the auth
  login error observed live returns PascalCase
  `{Details, StatusCode, Message, Data}`. `ApiClient` accepts both shapes
  (see `src/app/core/services/api-client.ts`).
- All HTTP goes through `ApiClient`; no component calls `HttpClient`
  directly. One functional interceptor (`authInterceptor`,
  `src/app/core/interceptors/auth.interceptor.ts`) attaches tokens and
  handles 401s.

### Token lifecycle

- Access and refresh tokens are stored in `localStorage`
  (`smarthub_access_token`, `smarthub_refresh_token`) together with their
  expiry timestamps (`smarthub_access_token_expires_at`,
  `smarthub_refresh_token_expires_at`, read from
  `AccessTokenExpiresAt` / `RefreshTokenExpiresAt` when the backend sends
  them). An unknown expiry never blocks a request — the backend is the
  authority on whether a token is valid; expiry is only used to avoid
  pointless refresh attempts and to gate the UI.
- **Refresh is single-flight.** Concurrent 401s share one in-flight
  `POST /auth/refresh` (`shareReplay(1)`); a successful refresh retries
  each failed request exactly once, with the new token (the
  `AUTH_RETRY` context flag prevents loops). If the refresh fails, or no
  unexpired refresh token exists, the session is cleared and the original
  401 is re-thrown — the interceptor never retries a refresh endpoint
  itself.
- **Logout is idempotent.** The session is cleared and the user is sent to
  `/` immediately; the `POST /auth/logout` call is best-effort in the
  background. A second logout while one is in flight is ignored, and a
  backend logout failure no longer leaves the user apparently signed in.
  (Logout is local-only unless the backend revokes the refresh token —
  see `docs/backend-cookie-auth-proposal.md`.)

### Trusted-origin token protection

Tokens are attached **only** to requests whose origin exactly equals
`environment.apiOrigin` (`https://smarthub.runasp.net`, both dev and prod).
The check (`src/app/core/security/trusted-origin.ts`) parses the URL with
`new URL()` and compares `origin` — never substring matching, so
`https://smarthub.runasp.net.evil.example/...` and
`https://evil.example/?x=smarthub.runasp.net` never receive a token.
The JWT is never sent to `/auth/*` endpoints, and never overrides an
explicitly set `Authorization` header.

### Guest cart

- A guest session (`POST /cart/session`) returns a cart id and guest token,
  stored in `localStorage` with its `ExpiresAt`. An expired guest session
  is dropped and a fresh one created; `Cart.clear()` now removes the cart
  id, guest token and expiry.
- The guest token (`X-Cart-Token`) is sent only to trusted `/cart` URLs,
  never to `/cart/session` itself.
- **Claim requires both tokens** (per the API's Swagger spec):
  `POST /cart/{id}/claim` sends `Authorization: Bearer <JWT>` **and**
  `X-Cart-Token`. Login chains the claim before navigating
  (`switchMap(() => cart.claim())`); a failed claim never blocks sign-in.

### Route guards and return URLs

- `authGuard` trusts `Auth.hasValidSession()` (user + both tokens +
  refresh not known-expired) instead of the raw `localStorage` user
  object, and clears a stale session before redirecting to `/user/login`.
- The requested URL is preserved as a `returnUrl` query param, but only
  after validation (`src/app/core/security/return-url.ts`): it must be a
  single-`/` relative path — absolute URLs, `//`, backslashes, `://`,
  CR/LF and `/user/login` itself are rejected, so the login page can never
  be used as an open-redirect hop.

### Required backend configuration

- CORS must allow the frontend origin. A preflight to `/auth/login` from
  `http://localhost:4200` currently returns
  `Access-Control-Allow-Origin: http://localhost:4200` with **no**
  `Access-Control-Allow-Credentials` — so cookie-based auth is not
  possible until the backend changes (see the proposal below).
- The backend must remain the authority on token validity, wishlist
  ownership (the frontend still sends a client `UserId` in
  `AddWishlistDTO` — the backend must ignore/validate it) and order
  ownership.

### CSRF / CORS requirements

- Phase 1 keeps the existing Bearer-token (no-cookie) flow, so there is no
  CSRF token to manage — but also no cookie-based protection. If the
  backend adopts the cookie proposal, it must add CSRF protection and
  `AllowCredentials` with an explicit origin (never `*`).

### Known security limitations (not fixed in Phase 1)

- **Tokens in `localStorage` are exposed to XSS.** Any script that runs
  in the page origin (e.g. via a compromised dependency) can read them.
  Mitigation requires the backend change in
  `docs/backend-cookie-auth-proposal.md` (HttpOnly refresh cookie);
  the frontend deliberately does not pretend `sessionStorage` or a
  half-finished cookie flow fixes this.
- **Guest token persistence contradicts the API guidance.** Swagger says
  of the guest token: "Do not share or persist this token." The frontend
  still persists it in `localStorage` so a guest cart survives a reload;
  the backend should treat guest tokens as short-lived and single-purpose.
- **Auth success shape is unverified live.** The login success payload
  was never observed with a real account (no test credentials were used);
  parsing is case-tolerant, but confirm it against a real login.
- **No Content Security Policy** is served by the backend (it does send
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `X-XSS-Protection: 1; mode=block`).
- **PII leaves the page:** avatar URLs are built via DiceBear with the
  user's name/email as the seed, and the contact form logs
  name/email/message with `console.log`.
- `isAdmin` is computed but no guard uses it; there is no admin area.

### Running the tests

```bash
npm test   # Karma + Jasmine, headless Chrome (see karma.conf.js)
```

`karma.conf.js` uses `CHROME_BIN` when set; otherwise it looks for a
Chrome-for-Testing binary under `../.cache/chrome-for-testing/` (this
workspace's setup — the bundled Chromium in this environment refuses to
start for Karma). On a normal dev machine, system Chrome on `PATH` is
used. The suite covers the trusted-origin helpers, return-URL validation,
auth-result normalization, the interceptor (token attachment, retry-once,
single-flight refresh), `Auth`, `ApiClient` envelope handling, the guard,
and the cart claim/expiry behaviour, plus the pre-existing component
specs.

### Phase 1b additions
See `docs/phase-1-security-report.md` (Phase 1b section): token-aware `isLoggedIn`, cross-tab sync, refresh keeps the session on network/5xx failures, central safe error messages, cart cleanup on logout, local initials avatar, and a Content Security Policy in `index.html`. Tokens are still in `localStorage`; HttpOnly cookie auth still needs backend changes.
