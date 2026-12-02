import { Injectable, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, Subject, map, tap, catchError, of, finalize, shareReplay } from 'rxjs';
import { ApiClient } from './api-client';
import { IAuthUser } from '../models/i-auth-user';
import { AuthResultDTO } from '../models/api-dtos';
import { normalizeAuthResult } from '../security/normalize-auth-result';
import { getSafeReturnUrl } from '../security/return-url';
import { ApiError } from '../models/api-response';

const USER_KEY = 'smarthub_auth_user';
const ACCESS_KEY = 'smarthub_access_token';
const REFRESH_KEY = 'smarthub_refresh_token';
const ACCESS_EXPIRES_KEY = 'smarthub_access_token_expires_at';
const REFRESH_EXPIRES_KEY = 'smarthub_refresh_token_expires_at';

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  userName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private api = inject(ApiClient);
  private router = inject(Router);

  private _currentUser = signal<IAuthUser | null>(this.loadUser());
  readonly currentUser = this._currentUser.asReadonly();
  /** Mirrors whether both tokens are present in storage (signals cannot watch localStorage). */
  private _hasTokens = signal<boolean>(this.readHasTokens());
  /**
   * Signed-in only when the user object AND both tokens exist. A user object
   * left in storage without tokens (tampered, partially cleared, cleared in
   * another tab) does not count. UI gate only; the backend stays the authority.
   */
  readonly isLoggedIn = computed(() => this._currentUser() !== null && this._hasTokens());
  readonly isAdmin = computed(() => this._currentUser()?.roles.includes('Admin') ?? false);

  /** Single-flight refresh: concurrent callers share one POST, never many. */
  /** Emits whenever a signed-in session ends (logout, rejected refresh, other tab). */
  private readonly _sessionEnded = new Subject<void>();
  readonly sessionEnded$ = this._sessionEnded.asObservable();

  private refreshInFlight$: Observable<boolean> | null = null;
  /** Single-flight logout: duplicate logout calls never fire a second POST. */
  private logoutInFlight = false;

  constructor() {
    // Cross-tab sync: another tab logging in/out/refreshing changes
    // localStorage; keep this tab's state consistent with it.
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => this.onStorageEvent(event));
    }
  }

  private readHasTokens(): boolean {
    return !!localStorage.getItem(ACCESS_KEY) && !!localStorage.getItem(REFRESH_KEY);
  }

  private onStorageEvent(event: StorageEvent): void {
    // `key === null` means the whole storage was cleared.
    const relevant = [USER_KEY, ACCESS_KEY, REFRESH_KEY, ACCESS_EXPIRES_KEY, REFRESH_EXPIRES_KEY];
    if (event.key !== null && !relevant.includes(event.key)) return;
    const wasSignedIn = this._currentUser() !== null;
    this._hasTokens.set(this.readHasTokens());
    this._currentUser.set(this.loadUser());
    if (wasSignedIn && (this._currentUser() === null || !this._hasTokens())) {
      this._currentUser.set(null);
      this._sessionEnded.next();
    }
  }

  // --- token access (used by the auth interceptor) ---
  get accessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY);
  }
  get refreshToken(): string | null {
    return localStorage.getItem(REFRESH_KEY);
  }

  private expiryOf(key: string): Date | null {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : new Date(parsed);
  }

  get accessTokenExpiresAt(): Date | null {
    return this.expiryOf(ACCESS_EXPIRES_KEY);
  }
  get refreshTokenExpiresAt(): Date | null {
    return this.expiryOf(REFRESH_EXPIRES_KEY);
  }

  /** True when a stored expiry exists and is already past. Unknown expiry never blocks. */
  isAccessTokenExpired(now: Date = new Date()): boolean {
    const expires = this.accessTokenExpiresAt;
    return expires !== null && expires.getTime() <= now.getTime();
  }
  isRefreshTokenExpired(now: Date = new Date()): boolean {
    const expires = this.refreshTokenExpiresAt;
    return expires !== null && expires.getTime() <= now.getTime();
  }

  /**
   * True when the frontend has a restorable session: a user, both tokens,
   * and a refresh token that is not known-expired. This is a UI gate only —
   * it is NOT proof the backend still accepts the session. The backend
   * remains the authority; an expired access token is renewed on demand
   * by the interceptor's 401 handling.
   */
  hasValidSession(): boolean {
    return (
      this._currentUser() !== null &&
      this.accessToken !== null &&
      this.refreshToken !== null &&
      !this.isRefreshTokenExpired()
    );
  }

  private loadUser(): IAuthUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const user = parsed as Partial<IAuthUser>;
      if (typeof user.id !== 'string' || typeof user.email !== 'string') return null;
      return {
        id: user.id,
        name: typeof user.name === 'string' ? user.name : user.email,
        email: user.email,
        roles: Array.isArray(user.roles) ? user.roles.filter((r): r is string => typeof r === 'string') : [],
      };
    } catch {
      return null;
    }
  }

  login(email: string, password: string): Observable<void> {
    return this.api.post<AuthResultDTO>('/auth/login', { Email: email, Password: password }).pipe(
      tap((result) => this.applyAuthResult(result)),
      map(() => void 0),
    );
  }

  register(payload: RegisterPayload): Observable<string> {
    return this.api
      .post<unknown>('/auth/register', {
        FirstName: payload.firstName,
        LastName: payload.lastName,
        UserName: payload.userName,
        Email: payload.email,
        Password: payload.password,
        ConfirmPassword: payload.confirmPassword,
      })
      .pipe(map(() => 'Account created. Check your email to confirm your account, then sign in.'));
  }

  /** Confirm an email address with the token from the verification link. */
  confirmEmail(email: string, token: string): Observable<void> {
    return this.api.get<unknown>('/auth/confirm-email', { email, token }).pipe(map(() => void 0));
  }

  /** Ask the backend to send a new verification email. */
  resendConfirmationEmail(email: string): Observable<void> {
    // [FromBody] string -> the body must be a JSON string literal.
    return this.api
      .post<unknown>('/auth/resend-confirmation-email', JSON.stringify(email))
      .pipe(map(() => void 0));
  }

  /**
   * Refresh the access token using the stored refresh token. Single source
   * of truth for the interceptor's 401 retry.
   *
   * Concurrent callers share ONE refresh POST (`shareReplay(1)`). The
   * shared observable is cleared in `finalize`, so a later 401 starts a
   * fresh attempt instead of replaying a stale result. A failed refresh
   * clears the session exactly once and resolves `false` — it never throws
   * and never retries by itself.
   */
  refresh(): Observable<boolean> {
    return this.refreshShared();
  }

  refreshShared(): Observable<boolean> {
    if (this.refreshInFlight$) return this.refreshInFlight$;
    const token = this.refreshToken;
    if (!token || this.isRefreshTokenExpired()) {
      this.clearSession();
      return of(false);
    }
    // [FromBody] string -> the body must be a JSON string literal.
    const shared$ = this.api.post<AuthResultDTO>('/auth/refresh', JSON.stringify(token)).pipe(
      tap((result) => this.applyAuthResult(result)),
      map(() => true),
      catchError((err: unknown) => {
        // Only an explicit rejection of the refresh token ends the session.
        // A network drop, 429 or 5xx is transient: keep the session so the
        // user is not signed out because their connection blinked.
        if (this.isTransientFailure(err)) return of(false);
        this.clearSession();
        return of(false);
      }),
      finalize(() => {
        this.refreshInFlight$ = null;
      }),
      shareReplay(1),
    );
    this.refreshInFlight$ = shared$;
    return shared$;
  }

  private isTransientFailure(err: unknown): boolean {
    if (!(err instanceof ApiError)) return false; // e.g. invalid auth payload: not transient
    return err.status === 0 || err.status === 429 || err.status >= 500;
  }

  /**
   * Called when the backend says 401 and the session cannot be renewed.
   * Ends the session and, if the user is on a protected page, sends them to
   * login with a validated return URL.
   */
  expireSession(): void {
    const currentUrl = this.router.url ?? '';
    this.clearSession();
    const protectedPrefixes = ['/checkout', '/user/profile', '/user/orders', '/user/wishlist'];
    if (protectedPrefixes.some((p) => currentUrl === p || currentUrl.startsWith(p + '/') || currentUrl.startsWith(p + '?'))) {
      const returnUrl = getSafeReturnUrl(currentUrl);
      this.router.navigate(['/user/login'], returnUrl ? { queryParams: { returnUrl } } : undefined);
    }
  }

  /**
   * Log out. Idempotent: a second call while a logout POST is in flight
   * does nothing. Local tokens are cleared immediately — even if the
   * backend call fails, the frontend must never stay authenticated.
   * The backend call is best-effort; its failure is swallowed, not shown
   * to the user as a failed logout.
   */
  logout(): void {
    if (this.logoutInFlight) return;
    const token = this.refreshToken;
    this.clearSession();
    this.router.navigate(['/']);
    if (!token) return;
    this.logoutInFlight = true;
    this.api.post<unknown>('/auth/logout', JSON.stringify(token)).subscribe({
      next: () => {
        this.logoutInFlight = false;
      },
      error: () => {
        this.logoutInFlight = false;
      },
    });
  }

  // Clears tokens + user without calling the API (used on 401 after failed refresh).
  clearSession(): void {
    const hadSession = this._currentUser() !== null || this.readHasTokens();
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(ACCESS_EXPIRES_KEY);
    localStorage.removeItem(REFRESH_EXPIRES_KEY);
    this._currentUser.set(null);
    this._hasTokens.set(false);
    if (hadSession) this._sessionEnded.next();
  }

  private applyAuthResult(result: unknown): void {
    const normalized = normalizeAuthResult(result);
    if (!normalized) {
      // Do not store a partial session. The caller (login/refresh) turns
      // this into a failed login or a failed refresh.
      throw new Error('Invalid authentication response.');
    }
    const user: IAuthUser = {
      id: normalized.UserId,
      name: normalized.FullName,
      email: normalized.Email,
      roles: normalized.Roles ?? [],
    };
    localStorage.setItem(ACCESS_KEY, normalized.AccessToken);
    localStorage.setItem(REFRESH_KEY, normalized.RefreshToken);
    if (normalized.AccessTokenExpiresAt) {
      localStorage.setItem(ACCESS_EXPIRES_KEY, normalized.AccessTokenExpiresAt);
    } else {
      localStorage.removeItem(ACCESS_EXPIRES_KEY);
    }
    if (normalized.RefreshTokenExpiresAt) {
      localStorage.setItem(REFRESH_EXPIRES_KEY, normalized.RefreshTokenExpiresAt);
    } else {
      localStorage.removeItem(REFRESH_EXPIRES_KEY);
    }
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this._currentUser.set(user);
    this._hasTokens.set(true);
  }
}
