// Case-tolerant parsing of the backend auth result.
//
// The backend is inconsistent about casing: catalog endpoints observed
// live return camelCase (`{data, success, message}`), while the auth
// login error observed live returns PascalCase
// (`{Details, StatusCode, Message, Data}`). Swagger defines no response
// schema for `/auth/login` or `/auth/refresh`, so the frontend must not
// assume either casing. This normalizer accepts both and returns the
// canonical PascalCase `AuthResultDTO` used by the rest of the app, or
// `null` when the payload is missing a token, user id or email.
//
// It never logs or throws on the raw payload: tokens must not appear in
// error messages or console output.

import { AuthResultDTO } from '../models/api-dtos';

type RawRecord = Record<string, unknown>;

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function pick(record: RawRecord, ...keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return undefined;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string');
  if (typeof value === 'string' && value.length > 0) return [value];
  return [];
}

/** Normalize a raw login/refresh payload to `AuthResultDTO`, or `null` if unusable. */
export function normalizeAuthResult(raw: unknown): AuthResultDTO | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as RawRecord;

  const accessToken = asString(pick(record, 'AccessToken', 'accessToken'));
  const refreshToken = asString(pick(record, 'RefreshToken', 'refreshToken'));
  const userId = asString(pick(record, 'UserId', 'userId'));
  const email = asString(pick(record, 'Email', 'email'));
  if (!accessToken || !refreshToken || !userId || !email) return null;

  const fullName = asString(pick(record, 'FullName', 'fullName')) ?? email;
  const phoneNumber = asString(pick(record, 'PhoneNumber', 'phoneNumber')) ?? '';
  const accessExpires = asString(
    pick(record, 'AccessTokenExpiresAt', 'accessTokenExpiresAt'),
  );
  const refreshExpires = asString(
    pick(record, 'RefreshTokenExpiresAt', 'refreshTokenExpiresAt'),
  );

  return {
    UserId: userId,
    FullName: fullName,
    PhoneNumber: phoneNumber,
    Email: email,
    AccessToken: accessToken,
    AccessTokenExpiresAt: accessExpires ?? '',
    RefreshToken: refreshToken,
    RefreshTokenExpiresAt: refreshExpires ?? '',
    Roles: asStringArray(pick(record, 'Roles', 'roles')),
  };
}
