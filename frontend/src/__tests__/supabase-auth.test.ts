import { describe, expect, it } from 'vitest';
import {
  getSupabaseAuthStorageKey,
  isInvalidRefreshTokenError,
  isJwtLikeToken,
  isSupabaseAuthStorageValueUsable,
} from '../lib/supabase-auth';

describe('Supabase auth helpers', () => {
  it('detects stale refresh token errors', () => {
    expect(
      isInvalidRefreshTokenError(
        new Error('Invalid Refresh Token: Refresh Token Not Found'),
      ),
    ).toBe(true);
  });

  it('does not classify unrelated errors as stale refresh token errors', () => {
    expect(isInvalidRefreshTokenError(new Error('Network request failed'))).toBe(false);
  });

  it('builds the Supabase auth storage key from the project URL', () => {
    expect(
      getSupabaseAuthStorageKey('https://hkfviknxdxdolmqdfzaw.supabase.co'),
    ).toBe('sb-hkfviknxdxdolmqdfzaw-auth-token');
  });

  it('accepts JWT-shaped access tokens', () => {
    expect(isJwtLikeToken('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature')).toBe(true);
  });

  it('rejects malformed access tokens before sending them to the backend', () => {
    expect(isJwtLikeToken('e2e-access-token')).toBe(false);
    expect(isJwtLikeToken('header.payload')).toBe(false);
    expect(isJwtLikeToken('header..signature')).toBe(false);
    expect(isJwtLikeToken(undefined)).toBe(false);
  });

  it('accepts usable Supabase auth storage values', () => {
    expect(
      isSupabaseAuthStorageValueUsable(JSON.stringify({
        access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature',
        expires_at: Math.floor(Date.now() / 1000) + 3_600,
        refresh_token: 'refresh-token',
      })),
    ).toBe(true);
  });

  it('rejects broken Supabase auth storage values before client startup', () => {
    expect(isSupabaseAuthStorageValueUsable('not-json')).toBe(false);
    expect(isSupabaseAuthStorageValueUsable(JSON.stringify({ refresh_token: 'refresh-token' }))).toBe(false);
    expect(
      isSupabaseAuthStorageValueUsable(JSON.stringify({
        access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature',
      })),
    ).toBe(false);
    expect(
      isSupabaseAuthStorageValueUsable(JSON.stringify({
        access_token: 'not-a-jwt',
        refresh_token: 'refresh-token',
      })),
    ).toBe(false);
    expect(
      isSupabaseAuthStorageValueUsable(JSON.stringify({
        access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature',
        expires_at: Math.floor(Date.now() / 1000) - 60,
        refresh_token: 'refresh-token',
      })),
    ).toBe(false);
  });
});
