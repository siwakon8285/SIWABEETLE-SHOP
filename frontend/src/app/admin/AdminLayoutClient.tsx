'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { admin2FACheck } from '@/lib/api';
import { ADMIN_2FA_REQUIRED_EVENT, forgetAdminTotpCode } from '@/lib/api/client';
import { ProfileSkeleton } from '@/components/shared/skeletons';

const NAV_ITEMS = [
  { href: '/admin', label: 'Dashboard', icon: 'fa-chart-line' },
  { href: '/admin/products', label: 'สินค้า', icon: 'fa-boxes-stacked' },
  { href: '/admin/orders', label: 'ออเดอร์', icon: 'fa-receipt' },
  { href: '/admin/settings', label: 'ตั้งค่า', icon: 'fa-shield-halved' },
  { href: '/admin/audit-logs', label: 'บันทึกผู้ดูแล', icon: 'fa-clock-rotate-left' },
  { href: '/admin/maintenance', label: 'Maintenance', icon: 'fa-screwdriver-wrench' },
];

function isActivePath(pathname: string, href: string) {
  if (href === '/admin') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AdminLayoutClient({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const { showToast } = useToast();
  const pathname = usePathname();
  const router = useRouter();
  const [verified, setVerified] = useState(false);
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  const userId = user?.id ?? null;
  const role = profile?.role ?? null;
  const totpEnabled = profile?.totp_enabled === true;
  const isSettingsPage = pathname === '/admin/settings';

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      router.replace('/auth/login?next=/admin');
      return;
    }
    if (role && role !== 'admin') {
      router.replace('/profile');
    }
  }, [loading, userId, role, router]);

  useEffect(() => {
    function handleAdmin2FARequired() {
      forgetAdminTotpCode();
      setVerified(false);
      setCode('');
      setError('เซสชัน 2FA หมดอายุ กรุณายืนยันอีกครั้ง');
    }

    window.addEventListener(ADMIN_2FA_REQUIRED_EVENT, handleAdmin2FARequired);
    return () => {
      window.removeEventListener(ADMIN_2FA_REQUIRED_EVENT, handleAdmin2FARequired);
      forgetAdminTotpCode();
    };
  }, []);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    setChecking(true);
    setError('');
    const ok = await admin2FACheck(code);
    setChecking(false);
    if (!ok) {
      setError('รหัส 2FA ไม่ถูกต้อง');
      return;
    }
    setVerified(true);
    setCode('');
    showToast('ยืนยัน 2FA สำเร็จ', 'success');
  }

  if (loading || !userId || !profile) return <ProfileSkeleton />;

  if (role !== 'admin') {
    return (
      <section className="container py-10">
        <div className="glass mx-auto max-w-xl p-8 text-center">
          <i className="fa-solid fa-lock mb-4 text-4xl text-red-300"></i>
          <h1 className="text-xl font-bold">ไม่มีสิทธิ์เข้าถึงหน้า Admin</h1>
          <Link href="/profile" className="btn-primary mt-6">กลับโปรไฟล์</Link>
        </div>
      </section>
    );
  }

  if (!totpEnabled && !isSettingsPage) {
    return (
      <section className="container py-10">
        <div className="glass mx-auto max-w-2xl p-8 text-center">
          <i className="fa-solid fa-shield-halved mb-4 text-4xl text-dappled-gold"></i>
          <h1 className="text-2xl font-bold">ต้องตั้งค่า 2FA ก่อนใช้งาน Admin</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-white/60">
            เพื่อให้ admin endpoint ยังเป็น zero-trust ให้เปิดใช้งาน TOTP ก่อนเข้าหน้าจัดการร้าน
          </p>
          <Link href="/admin/settings" className="btn-primary mt-6">ไปตั้งค่า 2FA</Link>
        </div>
      </section>
    );
  }

  if (totpEnabled && !verified) {
    return (
      <section className="container py-10">
        <div className="glass mx-auto max-w-md p-8">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-dappled-gold/30 bg-dappled-gold/10">
              <i className="fa-solid fa-lock text-2xl text-dappled-gold"></i>
            </div>
            <h1 className="text-2xl font-bold">ยืนยัน 2FA</h1>
            <p className="mt-2 text-sm text-white/60">กรอกรหัส Authenticator 6 หลักเพื่อเข้า Admin Dashboard</p>
          </div>
          <form onSubmit={handleVerify} className="mt-6 space-y-4">
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              autoFocus
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              className="w-full rounded-lg border border-dappled-gold/30 bg-black/35 px-4 py-3 text-center text-xl tracking-[8px] text-white outline-none focus:border-dappled-gold"
            />
            {error ? <p className="text-center text-sm text-red-300">{error}</p> : null}
            <button className="btn-primary w-full" disabled={checking || code.length !== 6}>
              {checking ? <i className="fa-solid fa-circle-notch fa-spin"></i> : <i className="fa-solid fa-unlock"></i>}
              ยืนยัน
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="container pb-14">
      <div className="mb-6 flex flex-col gap-4 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold text-light-moss">Admin</p>
          <h1 className="text-3xl font-bold text-white">Siwabeetle Dashboard</h1>
          <p className="mt-1 text-sm text-white/55">จัดการสินค้า ออเดอร์ สลิปโอนเงิน และความปลอดภัย</p>
        </div>
        <Link href="/profile" className="btn-secondary">
          <i className="fa-solid fa-user"></i>
          โปรไฟล์
        </Link>
      </div>

      <nav className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg border px-4 py-3 text-sm font-semibold transition ${
                active
                  ? 'border-light-moss bg-light-moss/15 text-light-moss'
                  : 'border-white/10 bg-white/[0.04] text-white/70 hover:border-light-moss/40 hover:text-white'
              }`}
            >
              <i className={`fa-solid ${item.icon} mr-2`}></i>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {children}
    </section>
  );
}
