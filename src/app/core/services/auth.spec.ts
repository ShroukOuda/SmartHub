import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { Auth } from './auth';

const API = 'https://smarthub.runasp.net/api/v1';

function loginBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    success: true,
    data: {
      userId: 'u-1',
      fullName: 'Shrouk Ouda',
      email: 'shrouk@example.com',
      accessToken: 'access-1',
      accessTokenExpiresAt: '2030-01-01T00:00:00Z',
      refreshToken: 'refresh-1',
      refreshTokenExpiresAt: '2030-02-01T00:00:00Z',
      roles: ['Customer'],
      ...overrides,
    },
  };
}

describe('Auth', () => {
  let auth: Auth;
  let httpMock: HttpTestingController;
  let navigateSpy: jasmine.Spy;

  beforeEach(() => {
    localStorage.clear();
    navigateSpy = jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: navigateSpy } },
      ],
    });
    auth = TestBed.inject(Auth);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('stores tokens, expiry and user on login success (camelCase payload)', () => {
    auth.login('shrouk@example.com', 'secret').subscribe();
    const req = httpMock.expectOne(`${API}/auth/login`);
    req.flush(loginBody());
    expect(localStorage.getItem('smarthub_access_token')).toBe('access-1');
    expect(localStorage.getItem('smarthub_refresh_token')).toBe('refresh-1');
    expect(localStorage.getItem('smarthub_access_token_expires_at')).toBe('2030-01-01T00:00:00Z');
    expect(auth.isLoggedIn()).toBeTrue();
    expect(auth.currentUser()?.email).toBe('shrouk@example.com');
    expect(auth.hasValidSession()).toBeTrue();
  });

  it('stores tokens on login success (PascalCase payload)', () => {
    auth.login('shrouk@example.com', 'secret').subscribe();
    const req = httpMock.expectOne(`${API}/auth/login`);
    req.flush({
      Success: true,
      Data: {
        UserId: 'u-1',
        FullName: 'Shrouk Ouda',
        Email: 'shrouk@example.com',
        AccessToken: 'access-1',
        AccessTokenExpiresAt: '2030-01-01T00:00:00Z',
        RefreshToken: 'refresh-1',
        RefreshTokenExpiresAt: '2030-02-01T00:00:00Z',
        Roles: [],
      },
    });
    expect(localStorage.getItem('smarthub_access_token')).toBe('access-1');
    expect(auth.isLoggedIn()).toBeTrue();
  });

  it('does not store a session when login fails or the payload has no tokens', () => {
    const error = jasmine.createSpy('error');
    auth.login('shrouk@example.com', 'wrong').subscribe({ error });
    const req = httpMock.expectOne(`${API}/auth/login`);
    req.flush({ success: true, data: { userId: 'u-1', email: 'x@y.z' } });
    expect(error).toHaveBeenCalled();
    expect(localStorage.getItem('smarthub_access_token')).toBeNull();
    expect(auth.isLoggedIn()).toBeFalse();
  });

  it('shares ONE refresh POST across concurrent refresh() calls', () => {
    localStorage.setItem('smarthub_refresh_token', 'refresh-1');
    localStorage.setItem('smarthub_access_token', 'access-1');
    localStorage.setItem(
      'smarthub_auth_user',
      JSON.stringify({ id: 'u-1', name: 'T', email: 't@example.com', roles: [] }),
    );
    const results: boolean[] = [];
    auth.refreshShared().subscribe((v) => results.push(v));
    auth.refreshShared().subscribe((v) => results.push(v));

    const req = httpMock.expectOne(`${API}/auth/refresh`);
    req.flush(loginBody({ accessToken: 'access-2', refreshToken: 'refresh-2' }));

    expect(results).toEqual([true, true]);
    expect(localStorage.getItem('smarthub_access_token')).toBe('access-2');
  });

  it('returns false without a request when there is no refresh token', () => {
    const results: boolean[] = [];
    auth.refreshShared().subscribe((v) => results.push(v));
    httpMock.expectNone(`${API}/auth/refresh`);
    expect(results).toEqual([false]);
  });

  it('returns false without a request when the refresh token is expired, and clears the session', () => {
    localStorage.setItem('smarthub_refresh_token', 'refresh-1');
    localStorage.setItem('smarthub_refresh_token_expires_at', '2020-01-01T00:00:00Z');
    localStorage.setItem('smarthub_access_token', 'access-1');
    const results: boolean[] = [];
    auth.refreshShared().subscribe((v) => results.push(v));
    httpMock.expectNone(`${API}/auth/refresh`);
    expect(results).toEqual([false]);
    expect(localStorage.getItem('smarthub_refresh_token')).toBeNull();
  });

  it('clears the session when refresh fails', () => {
    localStorage.setItem('smarthub_refresh_token', 'refresh-1');
    localStorage.setItem('smarthub_access_token', 'access-1');
    const results: boolean[] = [];
    auth.refreshShared().subscribe((v) => results.push(v));
    const req = httpMock.expectOne(`${API}/auth/refresh`);
    req.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(results).toEqual([false]);
    expect(localStorage.getItem('smarthub_access_token')).toBeNull();
    expect(auth.isLoggedIn()).toBeFalse();
  });

  it('logout clears local state immediately, fires one backend call, and ignores a second call', () => {
    localStorage.setItem('smarthub_refresh_token', 'refresh-1');
    localStorage.setItem('smarthub_access_token', 'access-1');
    localStorage.setItem(
      'smarthub_auth_user',
      JSON.stringify({ id: 'u-1', name: 'T', email: 't@example.com', roles: [] }),
    );

    auth.logout();
    auth.logout();

    // Local state is already gone, even though the backend call is in flight.
    expect(localStorage.getItem('smarthub_access_token')).toBeNull();
    expect(auth.isLoggedIn()).toBeFalse();
    expect(navigateSpy).toHaveBeenCalledWith(['/']);

    const req = httpMock.expectOne(`${API}/auth/logout`);
    req.flush({ success: true, data: null });
  });

  it('logout still clears local state when the backend call fails', () => {
    localStorage.setItem('smarthub_refresh_token', 'refresh-1');
    localStorage.setItem('smarthub_access_token', 'access-1');
    auth.logout();
    const req = httpMock.expectOne(`${API}/auth/logout`);
    req.flush({}, { status: 500, statusText: 'Server Error' });
    expect(localStorage.getItem('smarthub_access_token')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/']);
  });

  it('hasValidSession is false once the refresh token expiry has passed', () => {
    auth.login('shrouk@example.com', 'secret').subscribe();
    const req = httpMock.expectOne(`${API}/auth/login`);
    req.flush(loginBody());
    expect(auth.hasValidSession()).toBeTrue();

    localStorage.setItem('smarthub_refresh_token_expires_at', '2020-01-01T00:00:00Z');
    expect(auth.isRefreshTokenExpired()).toBeTrue();
    expect(auth.hasValidSession()).toBeFalse();
  });

  // ---- Phase 1b ----
  function seedSession(): void {
    localStorage.setItem('smarthub_refresh_token', 'refresh-1');
    localStorage.setItem('smarthub_access_token', 'access-1');
    localStorage.setItem(
      'smarthub_auth_user',
      JSON.stringify({ id: 'u-1', name: 'T', email: 't@example.com', roles: [] }),
    );
  }

  it('keeps the session when refresh fails with a network error or a 5xx/429 (transient)', () => {
    for (const status of [0, 500, 503, 429]) {
      seedSession();
      const results: boolean[] = [];
      auth.refreshShared().subscribe((v) => results.push(v));
      const req = httpMock.expectOne(`${API}/auth/refresh`);
      if (status === 0) req.error(new ProgressEvent('error'));
      else req.flush({}, { status, statusText: 'x' });
      expect(results).toEqual([false]);
      expect(localStorage.getItem('smarthub_refresh_token')).toBe('refresh-1');
    }
  });

  it('clears the session when the backend rejects the refresh token (400/401/403/404)', () => {
    for (const status of [400, 401, 403, 404]) {
      seedSession();
      auth.refreshShared().subscribe();
      httpMock.expectOne(`${API}/auth/refresh`).flush({}, { status, statusText: 'x' });
      expect(localStorage.getItem('smarthub_refresh_token')).toBeNull();
    }
  });

  it('isLoggedIn is false when a user object exists but tokens are missing', () => {
    localStorage.setItem(
      'smarthub_auth_user',
      JSON.stringify({ id: 'u-1', name: 'T', email: 't@example.com', roles: [] }),
    );
    // New instance reads storage: user present, tokens absent.
    const fresh = TestBed.runInInjectionContext(() => new Auth());
    expect(fresh.currentUser()).not.toBeNull();
    expect(fresh.isLoggedIn()).toBeFalse();
  });

  it('syncs with another tab: storage event after tokens are removed ends the session', () => {
    seedSession();
    const fresh = TestBed.runInInjectionContext(() => new Auth());
    expect(fresh.isLoggedIn()).toBeTrue();
    const ended = jasmine.createSpy('ended');
    fresh.sessionEnded$.subscribe(ended);

    localStorage.removeItem('smarthub_access_token');
    localStorage.removeItem('smarthub_refresh_token');
    localStorage.removeItem('smarthub_auth_user');
    window.dispatchEvent(new StorageEvent('storage', { key: 'smarthub_refresh_token' }));

    expect(fresh.isLoggedIn()).toBeFalse();
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('sessionEnded$ emits once on logout and not for an already-empty session', () => {
    const ended = jasmine.createSpy('ended');
    auth.sessionEnded$.subscribe(ended);
    auth.clearSession(); // nothing to end
    expect(ended).not.toHaveBeenCalled();
    seedSession();
    auth.logout();
    httpMock.expectOne(`${API}/auth/logout`).flush({ success: true, data: null });
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('expireSession sends the user to login with a safe returnUrl only from a protected page', () => {
    const router = TestBed.inject(Router) as unknown as { url: string };
    seedSession();
    router.url = '/user/orders';
    auth.expireSession();
    expect(navigateSpy).toHaveBeenCalledWith(['/user/login'], { queryParams: { returnUrl: '/user/orders' } });

    navigateSpy.calls.reset();
    seedSession();
    router.url = '/products';
    auth.expireSession();
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(auth.isLoggedIn()).toBeFalse();
  });

  it('does not store or send an avatar URL built from the user name or email', () => {
    auth.login('shrouk@example.com', 'secret').subscribe();
    httpMock.expectOne(`${API}/auth/login`).flush(loginBody());
    expect(localStorage.getItem('smarthub_auth_user')).not.toContain('dicebear');
    expect(auth.currentUser()?.avatar).toBeUndefined();
  });
});
