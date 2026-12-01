import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';

const API = 'https://smarthub.runasp.net/api/v1';

function setTokens(access = 'access-1', refresh = 'refresh-1'): void {
  localStorage.setItem('smarthub_access_token', access);
  localStorage.setItem('smarthub_refresh_token', refresh);
  localStorage.setItem(
    'smarthub_auth_user',
    JSON.stringify({ id: 'u-1', name: 'Test', email: 't@example.com', roles: [] }),
  );
}

function refreshSuccessBody(): Record<string, unknown> {
  return {
    success: true,
    data: {
      userId: 'u-1',
      fullName: 'Test',
      email: 't@example.com',
      accessToken: 'access-2',
      accessTokenExpiresAt: '2030-01-01T00:00:00Z',
      refreshToken: 'refresh-2',
      refreshTokenExpiresAt: '2030-02-01T00:00:00Z',
      roles: [],
    },
  };
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('adds the JWT to trusted API requests', () => {
    setTokens();
    http.get(`${API}/products`).subscribe();
    const req = httpMock.expectOne(`${API}/products`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer access-1');
    req.flush({});
  });

  it('does not add the JWT to external requests', () => {
    setTokens();
    http.get('https://api.example.com/data').subscribe();
    const req = httpMock.expectOne('https://api.example.com/data');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('does not leak the token through malicious URLs containing the API hostname', () => {
    setTokens();
    const urls = [
      'https://smarthub.runasp.net.evil.example/api/v1/products',
      'https://evil.example/?next=https://smarthub.runasp.net/api/v1/cart',
      'https://evil.example/api/v1/cart?host=smarthub.runasp.net',
    ];
    for (const url of urls) {
      http.get(url).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.headers.has('Authorization')).toBeFalse();
      expect(req.request.headers.has('X-Cart-Token')).toBeFalse();
      req.flush({});
    }
  });

  it('does not send the token to a different port', () => {
    setTokens();
    http.get('https://smarthub.runasp.net:8443/api/v1/products').subscribe();
    const req = httpMock.expectOne('https://smarthub.runasp.net:8443/api/v1/products');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('does not attach the JWT to auth endpoints', () => {
    setTokens();
    http.post(`${API}/auth/login`, { Email: 'a@b.c', Password: 'x' }).subscribe();
    const req = httpMock.expectOne(`${API}/auth/login`);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('preserves an explicitly configured Authorization header', () => {
    setTokens();
    http
      .get(`${API}/products`, { headers: { Authorization: 'Bearer explicit' } })
      .subscribe();
    const req = httpMock.expectOne(`${API}/products`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer explicit');
    req.flush({});
  });

  it('attaches the guest cart token to trusted cart requests only when anonymous', () => {
    localStorage.setItem('smarthub_cart_token', 'guest-1');
    http.get(`${API}/cart`).subscribe();
    const req = httpMock.expectOne(`${API}/cart`);
    expect(req.request.headers.get('X-Cart-Token')).toBe('guest-1');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('does not attach the guest token to external cart-like URLs', () => {
    localStorage.setItem('smarthub_cart_token', 'guest-1');
    http.get('https://evil.example/cart').subscribe();
    const req = httpMock.expectOne('https://evil.example/cart');
    expect(req.request.headers.has('X-Cart-Token')).toBeFalse();
    req.flush({});
  });

  it('attaches BOTH tokens on claim when authenticated', () => {
    setTokens();
    localStorage.setItem('smarthub_cart_token', 'guest-1');
    http.post(`${API}/cart/cart-1/claim`, {}).subscribe();
    const req = httpMock.expectOne(`${API}/cart/cart-1/claim`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer access-1');
    expect(req.request.headers.get('X-Cart-Token')).toBe('guest-1');
    req.flush({});
  });

  it('retries once after a successful refresh, with the new token', () => {
    setTokens();
    const next = jasmine.createSpy('next');
    const error = jasmine.createSpy('error');
    http.get(`${API}/products`).subscribe({ next, error });

    const first = httpMock.expectOne(`${API}/products`);
    expect(first.request.headers.get('Authorization')).toBe('Bearer access-1');
    first.flush({}, { status: 401, statusText: 'Unauthorized' });

    const refresh = httpMock.expectOne(`${API}/auth/refresh`);
    expect(refresh.request.headers.has('Authorization')).toBeFalse();
    refresh.flush(refreshSuccessBody());

    const retry = httpMock.expectOne(`${API}/products`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush({ ok: true });

    expect(next).toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(localStorage.getItem('smarthub_access_token')).toBe('access-2');
  });

  it('shares ONE refresh across multiple simultaneous 401 responses', () => {
    setTokens();
    http.get(`${API}/products`).subscribe();
    http.get(`${API}/orders`).subscribe();

    const p1 = httpMock.expectOne(`${API}/products`);
    const p2 = httpMock.expectOne(`${API}/orders`);
    p1.flush({}, { status: 401, statusText: 'Unauthorized' });
    p2.flush({}, { status: 401, statusText: 'Unauthorized' });

    // Exactly one refresh POST, not two.
    const refresh = httpMock.expectOne(`${API}/auth/refresh`);
    refresh.flush(refreshSuccessBody());

    const r1 = httpMock.expectOne(`${API}/products`);
    const r2 = httpMock.expectOne(`${API}/orders`);
    expect(r1.request.headers.get('Authorization')).toBe('Bearer access-2');
    expect(r2.request.headers.get('Authorization')).toBe('Bearer access-2');
    r1.flush({});
    r2.flush({});
  });

  it('clears the session and does not retry indefinitely when refresh fails', () => {
    setTokens();
    const error = jasmine.createSpy('error');
    http.get(`${API}/products`).subscribe({ error });

    const first = httpMock.expectOne(`${API}/products`);
    first.flush({}, { status: 401, statusText: 'Unauthorized' });

    const refresh = httpMock.expectOne(`${API}/auth/refresh`);
    refresh.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(error).toHaveBeenCalled();
    expect(localStorage.getItem('smarthub_access_token')).toBeNull();
    expect(localStorage.getItem('smarthub_refresh_token')).toBeNull();
    // No retried request was made.
    httpMock.expectNone(`${API}/products`);
  });

  it('does not recursively refresh the refresh endpoint itself', () => {
    setTokens();
    const error = jasmine.createSpy('error');
    http.post(`${API}/auth/refresh`, JSON.stringify('refresh-1')).subscribe({ error });

    const req = httpMock.expectOne(`${API}/auth/refresh`);
    req.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(error).toHaveBeenCalled();
    // Only the one request above; no second refresh was triggered.
    httpMock.expectNone(`${API}/auth/refresh`);
  });

  // ---- Phase 1b ----
  it('ends the session on a 401 for an authenticated request when there is no refresh token', () => {
    localStorage.setItem('smarthub_access_token', 'access-1');
    localStorage.setItem(
      'smarthub_auth_user',
      JSON.stringify({ id: 'u-1', name: 'T', email: 't@example.com', roles: [] }),
    );
    const error = jasmine.createSpy('error');
    http.get(`${API}/orders`).subscribe({ error });
    httpMock.expectOne(`${API}/orders`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(error).toHaveBeenCalled();
    expect(localStorage.getItem('smarthub_access_token')).toBeNull();
    expect(localStorage.getItem('smarthub_auth_user')).toBeNull();
    httpMock.expectNone(`${API}/auth/refresh`);
  });

  it('keeps the session when the refresh attempt fails with a server error', () => {
    setTokens();
    const error = jasmine.createSpy('error');
    http.get(`${API}/products`).subscribe({ error });
    httpMock.expectOne(`${API}/products`).flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne(`${API}/auth/refresh`).flush({}, { status: 503, statusText: 'Unavailable' });
    expect(error).toHaveBeenCalled();
    expect(localStorage.getItem('smarthub_refresh_token')).toBe('refresh-1');
  });

  it('does not end the session for a 401 on an anonymous (guest) request', () => {
    localStorage.setItem('smarthub_cart_token', 'guest-1');
    const error = jasmine.createSpy('error');
    http.get(`${API}/cart/c-1`).subscribe({ error });
    httpMock.expectOne(`${API}/cart/c-1`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(error).toHaveBeenCalled();
    expect(localStorage.getItem('smarthub_cart_token')).toBe('guest-1');
  });
});
