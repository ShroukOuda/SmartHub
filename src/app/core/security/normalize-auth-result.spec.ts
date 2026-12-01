import { normalizeAuthResult } from './normalize-auth-result';

const pascal = {
  UserId: 'u-1',
  FullName: 'Shrouk Ouda',
  PhoneNumber: '01000000000',
  Email: 'shrouk@example.com',
  AccessToken: 'access-1',
  AccessTokenExpiresAt: '2030-01-01T00:00:00Z',
  RefreshToken: 'refresh-1',
  RefreshTokenExpiresAt: '2030-02-01T00:00:00Z',
  Roles: ['Customer'],
};

const camel = {
  userId: 'u-1',
  fullName: 'Shrouk Ouda',
  phoneNumber: '01000000000',
  email: 'shrouk@example.com',
  accessToken: 'access-1',
  accessTokenExpiresAt: '2030-01-01T00:00:00Z',
  refreshToken: 'refresh-1',
  refreshTokenExpiresAt: '2030-02-01T00:00:00Z',
  roles: ['Customer'],
};

describe('normalizeAuthResult', () => {
  it('normalizes a PascalCase payload', () => {
    const result = normalizeAuthResult(pascal);
    expect(result).not.toBeNull();
    expect(result?.AccessToken).toBe('access-1');
    expect(result?.RefreshToken).toBe('refresh-1');
    expect(result?.UserId).toBe('u-1');
    expect(result?.Email).toBe('shrouk@example.com');
    expect(result?.Roles).toEqual(['Customer']);
  });

  it('normalizes a camelCase payload to the same shape', () => {
    const result = normalizeAuthResult(camel);
    expect(result).not.toBeNull();
    expect(result?.AccessToken).toBe('access-1');
    expect(result?.RefreshToken).toBe('refresh-1');
    expect(result?.AccessTokenExpiresAt).toBe('2030-01-01T00:00:00Z');
  });

  it('returns null when a token, user id or email is missing', () => {
    expect(normalizeAuthResult({ ...pascal, AccessToken: undefined })).toBeNull();
    expect(normalizeAuthResult({ ...camel, refreshToken: '' })).toBeNull();
    expect(normalizeAuthResult({ ...pascal, Email: undefined })).toBeNull();
    expect(normalizeAuthResult(null)).toBeNull();
    expect(normalizeAuthResult('Bearer abc')).toBeNull();
  });

  it('defaults missing roles to an empty array', () => {
    const { Roles, ...rest } = pascal;
    expect(normalizeAuthResult(rest)?.Roles).toEqual([]);
  });
});
