import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Wishlist } from './wishlist';

const API = 'https://smarthub.runasp.net/api/v1';

describe('Wishlist', () => {
  it('sends only the product id when adding (the backend takes the user from the JWT)', () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(Wishlist).add('p-1').subscribe();
    const req = http.expectOne(`${API}/wishlist`);
    expect(req.request.body).toEqual({ ProductId: 'p-1' });
    expect(JSON.stringify(req.request.body).toLowerCase()).not.toContain('userid');
    req.flush({ success: true, data: null });
    http.verify();
  });
});
