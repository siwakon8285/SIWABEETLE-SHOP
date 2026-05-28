// ==========================================
// Shared API Client - Infrastructure Layer
// apiFetch, getAuthHeaders, TOTP Session
// ==========================================

import type { ApiResponse } from '@/types';
import {
  clearSupabaseAuthStorage,
  isInvalidRefreshTokenError,
  isJwtLikeToken,
} from '../supabase-auth';
import { supabase, supabaseUrl } from '../supabase';

const API_URL = process.env.NEXT_PUBLIC_API_URL
  || (process.env.NODE_ENV === 'development' ? 'http://localhost:8080' : undefined);

if (!API_URL) {
  throw new Error('NEXT_PUBLIC_API_URL must be set');
}

let adminTotpSessionCode: { code: string; expiresAt: number } | null = null;
export const ADMIN_2FA_REQUIRED_EVENT = 'siwabeetle:admin-2fa-required';

export function rememberAdminTotpCode(code: string): void {
  adminTotpSessionCode = {
    code,
    expiresAt: Number.POSITIVE_INFINITY,
  };
}

export function forgetAdminTotpCode(): void {
  adminTotpSessionCode = null;
}

function getAdminTotpCode(): string | null {
  if (!adminTotpSessionCode) return null;
  if (Date.now() >= adminTotpSessionCode.expiresAt) {
    adminTotpSessionCode = null;
    return null;
  }
  return adminTotpSessionCode.code;
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  let accessToken: string | undefined;
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      if (isInvalidRefreshTokenError(error)) {
        clearSupabaseAuthStorage(supabaseUrl);
      }
    } else {
      const sessionAccessToken = session?.access_token;
      if (isJwtLikeToken(sessionAccessToken)) {
        accessToken = sessionAccessToken;
      } else if (sessionAccessToken) {
        clearSupabaseAuthStorage(supabaseUrl);
      }
    }
  } catch (error: unknown) {
    if (isInvalidRefreshTokenError(error)) {
      clearSupabaseAuthStorage(supabaseUrl);
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  if (typeof window !== 'undefined') {
    const totpCode = getAdminTotpCode();
    if (totpCode) {
      headers['X-TOTP-Code'] = totpCode;
    }
  }

  return headers;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const headers = await getAuthHeaders();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { ...headers, ...((options.headers as Record<string, string>) || {}) },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Network request failed';
    return { success: false, message };
  }

  if (!res.ok) {
    if (typeof window !== 'undefined' && res.status === 401 && path.startsWith('/api/v1/admin') && !path.includes('/2fa')) {
      forgetAdminTotpCode();
      window.dispatchEvent(new CustomEvent(ADMIN_2FA_REQUIRED_EVENT));
    }
    let text = '';
    try { text = await res.text(); } catch { /* ignore */ }
    if (text) {
      try {
        const parsed = JSON.parse(text) as { error?: unknown; message?: unknown };
        const message = typeof parsed.error === 'string'
          ? parsed.error
          : typeof parsed.message === 'string'
            ? parsed.message
            : text;
        return { success: false, message };
      } catch {
        return { success: false, message: text };
      }
    }
    return { success: false, message: `Error ${res.status}` };
  }

  try {
    return await res.json();
  } catch {
    let text = '';
    try { text = await res.text(); } catch { /* ignore */ }
    return { success: false, message: text || `Invalid JSON response (${res.status})` };
  }
}
