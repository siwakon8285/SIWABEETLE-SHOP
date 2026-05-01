'use client';

import NextImage from 'next/image';
import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { admin2FASetup, admin2FAVerify } from '@/lib/api';

export default function AdminSettingsPage() {
  const { profile, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [currentCode, setCurrentCode] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [qrBase64, setQrBase64] = useState('');
  const [secret, setSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const enabled = profile?.totp_enabled === true;

  async function startSetup() {
    if (enabled && currentCode.length !== 6) {
      showToast('กรุณากรอกรหัส 2FA ปัจจุบัน 6 หลักก่อนสร้าง QR ใหม่', 'warning');
      return;
    }

    setLoading(true);
    const data = await admin2FASetup(enabled ? currentCode : undefined);
    setLoading(false);
    if (!data) {
      showToast('สร้าง QR Code สำหรับ 2FA ไม่สำเร็จ', 'error');
      return;
    }
    setQrBase64(data.qr_base64);
    setSecret(data.secret);
    setVerifyCode('');
    showToast('สร้าง QR Code สำหรับ 2FA เรียบร้อย', 'success');
  }

  async function verifySetup(e: React.FormEvent) {
    e.preventDefault();
    if (verifyCode.length !== 6) return;
    setLoading(true);
    const ok = await admin2FAVerify(verifyCode);
    setLoading(false);
    if (!ok) {
      showToast('รหัส 2FA ไม่ถูกต้อง', 'error');
      return;
    }
    showToast('เปิดใช้งาน 2FA เรียบร้อย', 'success');
    setQrBase64('');
    setSecret('');
    setCurrentCode('');
    setVerifyCode('');
    await refreshProfile();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
      <section className="glass p-6">
        <h2 className="text-xl font-bold">2FA Settings</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Admin action ทั้งหมดต้องผ่าน TOTP เพื่อป้องกันกรณี session หรือ browser ถูกใช้งานต่อโดยไม่ได้ตั้งใจ
        </p>

        <div className="mt-5 rounded-lg border border-white/10 bg-white/[0.03] p-4">
          <p className="text-sm text-white/55">สถานะปัจจุบัน</p>
          <p className={`mt-1 text-lg font-bold ${enabled ? 'text-green-300' : 'text-dappled-gold'}`}>
            {enabled ? 'เปิดใช้งานแล้ว' : 'ยังไม่ได้เปิดใช้งาน'}
          </p>
        </div>

        <div className="mt-5 space-y-4">
          {enabled ? (
            <div className="form-group">
              <label>รหัส 2FA ปัจจุบัน</label>
              <input
                value={currentCode}
                onChange={(e) => setCurrentCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
              />
            </div>
          ) : null}

          <button onClick={startSetup} className="btn-primary" disabled={loading}>
            {loading ? <i className="fa-solid fa-circle-notch fa-spin"></i> : <i className="fa-solid fa-qrcode"></i>}
            {enabled ? 'สร้าง QR ใหม่' : 'เริ่มตั้งค่า 2FA'}
          </button>
        </div>
      </section>

      <aside className="glass p-6">
        <h2 className="text-xl font-bold">ยืนยันอุปกรณ์</h2>
        {qrBase64 ? (
          <>
            <div className="mt-5 rounded-lg bg-white p-4">
              <NextImage
                src={`data:image/png;base64,${qrBase64}`}
                alt="2FA QR Code"
                width={320}
                height={320}
                className="mx-auto"
                unoptimized
              />
            </div>
            {secret ? (
              <div className="mt-4 rounded-lg border border-dappled-gold/25 bg-dappled-gold/10 p-3 text-center">
                <p className="text-xs text-white/55">Manual key</p>
                <code className="break-all text-sm font-bold tracking-[2px] text-dappled-gold">{secret}</code>
              </div>
            ) : null}

            <form onSubmit={verifySetup} className="mt-5 space-y-4">
              <input
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                maxLength={6}
                placeholder="รหัส 6 หลักจาก Authenticator"
                className="w-full rounded-lg border border-white/15 bg-black/30 px-4 py-3 text-center text-white outline-none focus:border-light-moss"
              />
              <button className="btn-primary w-full" disabled={loading || verifyCode.length !== 6}>
                <i className="fa-solid fa-check"></i>
                ยืนยันและเปิดใช้งาน
              </button>
            </form>
          </>
        ) : (
          <div className="mt-5 rounded-lg border border-white/10 bg-white/[0.03] p-8 text-center text-white/55">
            กดเริ่มตั้งค่าเพื่อสร้าง QR Code
          </div>
        )}
      </aside>
    </div>
  );
}
