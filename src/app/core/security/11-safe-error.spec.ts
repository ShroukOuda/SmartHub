import { safeErrorMessage, looksSafeToShow } from './safe-error';

describe('safeErrorMessage', () => {
  it('keeps a plain backend sentence for 400 and 409', () => {
    expect(safeErrorMessage(400, 'Invalid email or password.')).toBe('Invalid email or password.');
    expect(safeErrorMessage(409, 'Email already registered.')).toBe('Email already registered.');
  });

  it('uses fixed messages for 401, 403, 404, 429, 5xx and network failure', () => {
    expect(safeErrorMessage(401, 'jwt expired at Foo.Bar()')).toContain('session has expired');
    expect(safeErrorMessage(403, 'Role Admin required')).toContain('permission');
    expect(safeErrorMessage(404, 'Wishlist item with ID 123 not found.')).toContain('not found');
    expect(safeErrorMessage(429, 'x')).toContain('Too many requests');
    expect(safeErrorMessage(500, 'NullReferenceException at X.cs:line 4')).toContain('our side');
    expect(safeErrorMessage(503, 'x')).toContain('our side');
    expect(safeErrorMessage(0, 'x')).toContain('Cannot reach the server');
  });

  it('never shows stack traces, exception dumps or JWT-looking text, even on 400', () => {
    expect(safeErrorMessage(400, 'System.InvalidOperationException: boom\n at A.B() in C.cs:line 9')).not.toContain('Exception');
    expect(looksSafeToShow('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc')).toBeFalse();
    expect(looksSafeToShow('x'.repeat(400))).toBeFalse();
    expect(looksSafeToShow(undefined)).toBeFalse();
  });
});
