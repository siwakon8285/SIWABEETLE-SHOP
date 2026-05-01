// ==========================================
// Admin 2FA API — Use Case: Two-Factor Auth
// ==========================================

import { apiFetch, rememberAdminTotpCode } from '../client';

export async function admin2FASetup(totpCode?: string): Promise<{ qr_base64: string; secret: string } | null> {
  const extraHeaders: Record<string, string> = {};
  if (totpCode) {
    extraHeaders['X-TOTP-Code'] = totpCode;
  }
  const res = await apiFetch<{ qr_base64: string; secret: string }>('/api/v1/admin/2fa/setup', {
    method: 'POST',
    headers: extraHeaders,
  });
  return res.data || null;
}

export async function admin2FAVerify(code: string): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/admin/2fa/verify', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
  if (res.success) {
    rememberAdminTotpCode(code);
  }
  return res.success;
}

// ตรวจสอบรหัส 2FA โดยไม่เปลี่ยนสถานะ — ใช้เป็น Gate ก่อนเข้าเมนูแอดมิน
export async function admin2FACheck(code: string): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/admin/2fa/check', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
  const verified = res.success && res.data === true;
  if (verified) {
    rememberAdminTotpCode(code);
  }
  return verified;
}

// ล้าง 2FA Session ใน Redis (ใช้ตอน logout)
export async function admin2FALogout(): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/admin/2fa/logout', {
    method: 'POST',
  });
  return res.success;
}
