import { Injectable, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap, catchError, of } from 'rxjs';
import { ApiClient } from './api-client';
import { IAuthUser } from '../models/i-auth-user';
import { AuthResultDTO } from '../models/api-dtos';

const USER_KEY = 'smarthub_auth_user';
const ACCESS_KEY = 'smarthub_access_token';
const REFRESH_KEY = 'smarthub_refresh_token';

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
  readonly isLoggedIn = computed(() => this._currentUser() !== null);
  readonly isAdmin = computed(() => this._currentUser()?.roles.includes('Admin') ?? false);

  // --- token access (used by the auth interceptor) ---
  get accessToken(): string | null { return localStorage.getItem(ACCESS_KEY); }
  get refreshToken(): string | null { return localStorage.getItem(REFRESH_KEY); }

  private loadUser(): IAuthUser | null {
    try {
      const s = localStorage.getItem(USER_KEY);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  }

  login(email: string, password: string): Observable<void> {
    return this.api.post<AuthResultDTO>('/auth/login', { Email: email, Password: password }).pipe(
      tap(result => this.applyAuthResult(result)),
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

  // Refresh the access token using the stored refresh token. Single source of
  // truth for the interceptor's 401 retry.
  refresh(): Observable<boolean> {
    const token = this.refreshToken;
    if (!token) return of(false);
    // [FromBody] string -> the body must be a JSON string literal.
    return this.api.post<AuthResultDTO>('/auth/refresh', JSON.stringify(token)).pipe(
      tap(result => this.applyAuthResult(result)),
      map(() => true),
      catchError(() => {
        this.clearSession();
        return of(false);
      }),
    );
  }

  logout(): void {
    const token = this.refreshToken;
    if (token) {
      this.api.post<unknown>('/auth/logout', JSON.stringify(token)).subscribe({ error: () => void 0 });
    }
    this.clearSession();
    this.router.navigate(['/']);
  }

  // Clears tokens + user without calling the API (used on 401 after failed refresh).
  clearSession(): void {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    this._currentUser.set(null);
  }

  private applyAuthResult(result: AuthResultDTO): void {
    const user: IAuthUser = {
      id: result.UserId,
      name: result.FullName,
      email: result.Email,
      avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(result.FullName || result.Email)}&backgroundColor=2563eb&textColor=ffffff`,
      roles: result.Roles ?? [],
    };
    localStorage.setItem(ACCESS_KEY, result.AccessToken);
    localStorage.setItem(REFRESH_KEY, result.RefreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this._currentUser.set(user);
  }
}
