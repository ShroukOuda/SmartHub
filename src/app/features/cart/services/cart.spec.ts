import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { Cart } from './cart';
import { authInterceptor } from '../../../core/interceptors/auth.interceptor';

const API = 'https://smarthub.runasp.net/api/v1';

describe('Cart (guest session security)', () => {
  let cart: Cart;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
      ],
    });
    cart = TestBed.inject(Cart);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('claim() does nothing without a cart id', () => {
    const next = jasmine.createSpy('next');
    cart.claim().subscribe({ next });
    httpMock.expectNone(`${API}/cart/`);
    expect(next).toHaveBeenCalled();
  });

  it('claim() sends BOTH the JWT and the guest token', () => {
    localStorage.setItem('smarthub_cart_id', 'cart-1');
    localStorage.setItem('smarthub_cart_token', 'guest-1');
    localStorage.setItem('smarthub_access_token', 'access-1');
    localStorage.setItem('smarthub_refresh_token', 'refresh-1');

    cart.claim().subscribe();
    const req = httpMock.expectOne(`${API}/cart/cart-1/claim`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer access-1');
    expect(req.request.headers.get('X-Cart-Token')).toBe('guest-1');
    req.flush({ success: true, data: null });
  });

  it('claim() swallows a backend failure instead of blocking sign-in', () => {
    localStorage.setItem('smarthub_cart_id', 'cart-1');
    const next = jasmine.createSpy('next');
    const error = jasmine.createSpy('error');
    cart.claim().subscribe({ next, error });
    const req = httpMock.expectOne(`${API}/cart/cart-1/claim`);
    req.flush({}, { status: 500, statusText: 'Server Error' });
    expect(next).toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('isGuestSessionExpired honours the stored expiry', () => {
    localStorage.setItem('smarthub_cart_token_expires_at', '2020-01-01T00:00:00Z');
    expect(cart.isGuestSessionExpired()).toBeTrue();
    localStorage.setItem('smarthub_cart_token_expires_at', '2030-01-01T00:00:00Z');
    expect(cart.isGuestSessionExpired()).toBeFalse();
    localStorage.removeItem('smarthub_cart_token_expires_at');
    expect(cart.isGuestSessionExpired()).toBeFalse();
  });

  it('clear() removes the cart id, guest token and expiry, not just the items', () => {
    localStorage.setItem('smarthub_cart_id', 'cart-1');
    localStorage.setItem('smarthub_cart_token', 'guest-1');
    localStorage.setItem('smarthub_cart_token_expires_at', '2030-01-01T00:00:00Z');
    cart.clear();
    expect(localStorage.getItem('smarthub_cart_id')).toBeNull();
    expect(localStorage.getItem('smarthub_cart_token')).toBeNull();
    expect(localStorage.getItem('smarthub_cart_token_expires_at')).toBeNull();
  });
});
