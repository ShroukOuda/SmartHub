import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { initAuthSession } from './app.config';
import { Auth } from './core/services/auth';
import { Cart } from './features/cart/services/cart';

const API = 'https://smarthub.runasp.net/api/v1';

describe('initAuthSession', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });
  afterEach(() => localStorage.clear());

  it('clears the cart session (id, guest token, items) when the signed-in session ends', () => {
    localStorage.setItem('smarthub_access_token', 'a');
    localStorage.setItem('smarthub_refresh_token', 'r');
    localStorage.setItem(
      'smarthub_auth_user',
      JSON.stringify({ id: 'u-1', name: 'T', email: 't@example.com', roles: [] }),
    );
    localStorage.setItem('smarthub_cart_id', 'cart-1');
    localStorage.setItem('smarthub_cart_token', 'guest-1');
    const auth = TestBed.inject(Auth);
    TestBed.inject(Cart);
    TestBed.runInInjectionContext(() => initAuthSession());

    auth.clearSession();

    expect(localStorage.getItem('smarthub_cart_token')).toBeNull();
    expect(localStorage.getItem('smarthub_cart_id')).toBeNull();
  });

  it('refreshes at startup when the restored access token is already expired', async () => {
    localStorage.setItem('smarthub_access_token', 'a');
    localStorage.setItem('smarthub_refresh_token', 'r');
    localStorage.setItem('smarthub_access_token_expires_at', '2020-01-01T00:00:00Z');
    localStorage.setItem(
      'smarthub_auth_user',
      JSON.stringify({ id: 'u-1', name: 'T', email: 't@example.com', roles: [] }),
    );
    const http = TestBed.inject(HttpTestingController);
    const done = TestBed.runInInjectionContext(() => initAuthSession());
    http.expectOne(`${API}/auth/refresh`).flush({}, { status: 503, statusText: 'x' });
    await done;
    // Transient failure: session kept.
    expect(localStorage.getItem('smarthub_refresh_token')).toBe('r');
    http.verify();
  });
});
