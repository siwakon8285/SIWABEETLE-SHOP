import { describe, expect, it } from 'vitest';
import {
  getSupabaseAuthStorageKey,
  isInvalidRefreshTokenError,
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
});
