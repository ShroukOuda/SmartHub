import {
  isAuthEndpointUrl,
  isCartClaimUrl,
  isCartSessionUrl,
  isCartUrl,
  isTrustedApiUrl,
} from './trusted-origin';

describe('isTrustedApiUrl', () => {
  it('accepts the configured backend origin', () => {
    expect(isTrustedApiUrl('https://smarthub.runasp.net/api/v1/products')).toBeTrue();
    expect(isTrustedApiUrl('https://smarthub.runasp.net/api/v1/auth/login')).toBeTrue();
  });

  it('accepts relative API URLs resolved against the API base', () => {
    expect(isTrustedApiUrl('/api/v1/products')).toBeTrue();
  });

  it('rejects a different domain, even one that contains the API hostname', () => {
    expect(isTrustedApiUrl('https://smarthub.runasp.net.evil.example/api/v1/products')).toBeFalse();
    expect(isTrustedApiUrl('https://evil-smarthub.runasp.net/api/v1/products')).toBeFalse();
    expect(isTrustedApiUrl('https://api.example.com/data')).toBeFalse();
  });

  it('rejects the API hostname in a path or query string on another origin', () => {
    expect(
      isTrustedApiUrl('https://evil.example/?next=https://smarthub.runasp.net/api/v1/cart'),
    ).toBeFalse();
    expect(
      isTrustedApiUrl('https://evil.example/api/v1/cart?host=smarthub.runasp.net'),
    ).toBeFalse();
  });

  it('rejects a different port and a different scheme', () => {
    expect(isTrustedApiUrl('https://smarthub.runasp.net:8443/api/v1/products')).toBeFalse();
    expect(isTrustedApiUrl('http://smarthub.runasp.net/api/v1/products')).toBeFalse();
  });

  it('rejects invalid URLs', () => {
    expect(isTrustedApiUrl('not a url :::')).toBeFalse();
    expect(isTrustedApiUrl('')).toBeFalse();
  });
});

describe('isAuthEndpointUrl', () => {
  it('matches login, register, refresh, logout and password flows on the trusted origin', () => {
    for (const ep of ['login', 'register', 'refresh', 'logout', 'forgot-password', 'reset-password']) {
      expect(isAuthEndpointUrl(`https://smarthub.runasp.net/api/v1/auth/${ep}`)).toBeTrue();
    }
  });

  it('does not match other trusted endpoints or auth paths on other origins', () => {
    expect(isAuthEndpointUrl('https://smarthub.runasp.net/api/v1/products')).toBeFalse();
    expect(isAuthEndpointUrl('https://evil.example/api/v1/auth/login')).toBeFalse();
    expect(isAuthEndpointUrl('https://smarthub.runasp.net/api/v1/auth/profile')).toBeFalse();
  });
});

describe('cart URL helpers', () => {
  it('identifies cart, session and claim URLs on the trusted origin only', () => {
    expect(isCartUrl('https://smarthub.runasp.net/api/v1/cart')).toBeTrue();
    expect(isCartUrl('https://smarthub.runasp.net/api/v1/cart/abc/items/1')).toBeTrue();
    expect(isCartUrl('https://smarthub.runasp.net/api/v1/products')).toBeFalse();
    expect(isCartUrl('https://evil.example/api/v1/cart')).toBeFalse();
    expect(isCartSessionUrl('https://smarthub.runasp.net/api/v1/cart/session')).toBeTrue();
    expect(isCartSessionUrl('https://smarthub.runasp.net/api/v1/cart')).toBeFalse();
    expect(isCartClaimUrl('https://smarthub.runasp.net/api/v1/cart/abc-123/claim')).toBeTrue();
    expect(isCartClaimUrl('https://smarthub.runasp.net/api/v1/cart/abc-123')).toBeFalse();
    expect(isCartClaimUrl('https://evil.example/api/v1/cart/abc/claim')).toBeFalse();
  });
});
