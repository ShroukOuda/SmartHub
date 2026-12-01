// Safe return-URL validation for the auth guard and the login page.
//
// A return URL is only honoured when it is a same-origin relative path:
// it must start with a single `/`, must not be protocol-relative (`//`),
// must not contain a scheme (`://`), a backslash, or CR/LF, and must not
// point back at the login page itself (which would loop). Anything else
// is rejected and the caller falls back to `/`.

export function isSafeReturnUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const value = url.trim();
  if (!value.startsWith('/')) return false;
  if (value.startsWith('//') || value.startsWith('/\\')) return false;
  if (value.includes('://') || value.includes('\\')) return false;
  if (/[\r\n]/.test(value)) return false;
  // Split off query/fragment before comparing the path.
  const path = value.split(/[?#]/, 1)[0];
  if (path === '/user/login' || path.startsWith('/user/login/')) return false;
  return true;
}

/** Returns the URL when it is safe, otherwise `null`. */
export function getSafeReturnUrl(url: string | null | undefined): string | null {
  return isSafeReturnUrl(url) ? (url as string).trim() : null;
}
