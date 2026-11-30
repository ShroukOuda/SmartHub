import { getSafeReturnUrl, isSafeReturnUrl } from './return-url';

describe('isSafeReturnUrl', () => {
  it('accepts same-origin relative paths, including query strings', () => {
    expect(isSafeReturnUrl('/checkout')).toBeTrue();
    expect(isSafeReturnUrl('/user/orders/123')).toBeTrue();
    expect(isSafeReturnUrl('/products?search=phone')).toBeTrue();
    expect(isSafeReturnUrl('/')).toBeTrue();
  });

  it('rejects absolute, protocol-relative and scheme URLs', () => {
    expect(isSafeReturnUrl('https://evil.example/phish')).toBeFalse();
    expect(isSafeReturnUrl('http://evil.example/')).toBeFalse();
    expect(isSafeReturnUrl('//evil.example/')).toBeFalse();
    expect(isSafeReturnUrl('javascript:alert(1)')).toBeFalse();
  });

  it('rejects backslashes, CR/LF and the login page itself', () => {
    expect(isSafeReturnUrl('/\\evil.example')).toBeFalse();
    expect(isSafeReturnUrl('/checkout\\@evil.example')).toBeFalse();
    expect(isSafeReturnUrl('/checkout\nhttps://evil.example')).toBeFalse();
    expect(isSafeReturnUrl('/user/login')).toBeFalse();
  });

  it('rejects empty and missing values', () => {
    expect(isSafeReturnUrl('')).toBeFalse();
    expect(isSafeReturnUrl(null)).toBeFalse();
    expect(isSafeReturnUrl(undefined)).toBeFalse();
  });
});

describe('getSafeReturnUrl', () => {
  it('returns the URL when safe and null otherwise', () => {
    expect(getSafeReturnUrl('/checkout')).toBe('/checkout');
    expect(getSafeReturnUrl('https://evil.example/')).toBeNull();
  });
});
