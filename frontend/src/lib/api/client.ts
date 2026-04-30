// ==========================================
// Shared API Client — Infrastructure Layer
// apiFetch, getAuthHeaders, TOTP Session
// ==========================================

import type { ApiResponse } from '@/types';
import { supabase } from '../supabase';

const API_URL = process.env.NEXT_PUBLIC_API_URL
  || (process.env.NODE_ENV === 'development' ? 'http://localhost:8080' : undefined);

if (!API_URL) {
  throw new Error('NEXT_PUBLIC_API_URL must be set');
}

let adminTotpSessionCode: { code: string; expiresAt: number } | null = null;

export function rememberAdminTotpCode(code: string): void {
  adminTotpSessionCode = {
    code,
    expiresAt: Date.now() + 60_000,
  };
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
  const { data: { session } } = await supabase.auth.getSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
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
      headers: { ...headers, ...(options.headers as Record<string, string> || {}) },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Network request failed';
    return { success: false, message };
  }

  if (res.status === 401 && path.startsWith('/api/v1/admin') && !path.includes('/2fa')) {
    if (typeof window !== 'undefined') {
      const code = await new Promise<string | null>(resolve => {
        setTimeout(() => {
          resolve(window.prompt('การเข้าถึงถูกปฏิเสธ (401) หากคุณเปิด 2FA กรุณากรอกรหัส Authenticator 6 หลัก:'));
        }, 100);
      });
      
      if (code && code.length === 6) {
        rememberAdminTotpCode(code);
        const retryHeaders = await getAuthHeaders();
        let retryRes: Response;
        try {
          retryRes = await fetch(`${API_URL}${path}`, {
            ...options,
            headers: { ...retryHeaders, ...(options.headers as Record<string, string> || {}) },
          });
          } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Network request failed';
          return { success: false, message };
        }
        if (!retryRes.ok) {
          adminTotpSessionCode = null;
          let text = '';
          try { text = await retryRes.text(); } catch { /* ignore */ }
          return { success: false, message: text || `Error ${retryRes.status}` };
        }
        try {
          return await retryRes.json();
        } catch {
          let text = '';
          try { text = await retryRes.text(); } catch { /* ignore */ }
          return { success: false, message: text || `Invalid JSON response (${retryRes.status})` };
        }
      }
    }
  }

  if (!res.ok) {
    let text = '';
    try { text = await res.text(); } catch { /* ignore */ }
    return { success: false, message: text || `Error ${res.status}` };
  }

  try {
    return await res.json();
  } catch {
    let text = '';
    try { text = await res.text(); } catch { /* ignore */ }
    return { success: false, message: text || `Invalid JSON response (${res.status})` };
  }
}
