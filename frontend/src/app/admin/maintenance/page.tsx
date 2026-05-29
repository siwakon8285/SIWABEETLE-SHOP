'use client';

import { useEffect, useState } from 'react';
import {
  adminFetchMaintenanceSnapshot,
  adminInvalidateMaintenanceCache,
} from '@/lib/api';
import {
  STATUS_LABELS,
  type MaintenanceCacheTarget,
  type MaintenanceSnapshot,
  type OrderStatus,
} from '@/types';
import { useToast } from '@/components/Toast';

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || '';
const READY_URL = BACKEND_URL ? `${BACKEND_URL}/ready` : '';

const QUICK_LINKS = [
  {
    label: 'Supabase',
    description: 'ฐานข้อมูล Auth Storage และ RLS',
    href: 'https://supabase.com/dashboard',
    icon: 'fa-database',
  },
  {
    label: 'Render',
    description: 'Backend service และ runtime logs',
    href: 'https://dashboard.render.com',
    icon: 'fa-server',
  },
  {
    label: 'Vercel',
    description: 'Frontend deployment และ analytics',
    href: 'https://vercel.com/siwakon8285s-projects/siwabeetle-shop',
    icon: 'fa-cloud',
  },
];

const CACHE_ACTIONS: Array<{
  cacheType: MaintenanceCacheTarget;
  label: string;
  description: string;
  icon: string;
}> = [
  {
    cacheType: 'products',
    label: 'ล้าง Cache สินค้า',
    description: 'รีเฟรชรายการสินค้า หมวดหมู่ และรายละเอียดสินค้า',
    icon: 'fa-boxes-stacked',
  },
  {
    cacheType: 'orders',
    label: 'ล้าง Cache ออเดอร์',
    description: 'รีเฟรชข้อมูลออเดอร์และประวัติที่ cache ไว้',
    icon: 'fa-receipt',
  },
];

function formatNumber(value: number) {
  return value.toLocaleString('th-TH');
}

function formatUptime(seconds: number) {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);

  if (days > 0) return `${days} วัน ${hours} ชม.`;
  if (hours > 0) return `${hours} ชม. ${minutes} นาที`;
  return `${Math.max(1, minutes)} นาที`;
}

function statusLabel(status: string) {
  if (status in STATUS_LABELS) {
    return STATUS_LABELS[status as OrderStatus];
  }
  return status;
}

function serviceTone(value: string) {
  return value === 'ok'
    ? 'border-emerald-300/25 bg-emerald-400/10 text-emerald-100'
    : 'border-amber-300/25 bg-amber-400/10 text-amber-100';
}

export default function AdminMaintenancePage() {
  const { showToast } = useToast();
  const [snapshot, setSnapshot] = useState<MaintenanceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invalidating, setInvalidating] = useState<MaintenanceCacheTarget | null>(null);

  async function loadSnapshot() {
    setLoading(true);
    setError('');
    try {
      const data = await adminFetchMaintenanceSnapshot();
      setSnapshot(data);
      if (!data) {
        setError('โหลดสถานะระบบไม่สำเร็จ');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'โหลดสถานะระบบไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await adminFetchMaintenanceSnapshot();
        if (active) {
          setSnapshot(data);
          setError(data ? '' : 'โหลดสถานะระบบไม่สำเร็จ');
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : 'โหลดสถานะระบบไม่สำเร็จ');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  async function handleInvalidate(cacheType: MaintenanceCacheTarget) {
    setInvalidating(cacheType);
    try {
      const result = await adminInvalidateMaintenanceCache(cacheType);
      const label = cacheType === 'products' ? 'สินค้า' : 'ออเดอร์';
      const count = formatNumber(result.invalidated_keys);
      const redisMessage = result.redis === 'ok' ? `ล้างแล้ว ${count} keys` : 'Redis ไม่ได้เปิดใช้งาน จึงไม่มี cache ให้ล้าง';
      showToast(`Cache ${label}: ${redisMessage}`, result.redis === 'ok' ? 'success' : 'warning');
      await loadSnapshot();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'ล้าง cache ไม่สำเร็จ', 'error');
    } finally {
      setInvalidating(null);
    }
  }

  if (loading) {
    return (
      <div className="glass p-8 text-center text-light-moss">
        <span className="spinner"></span>
      </div>
    );
  }

  if (!snapshot || error) {
    return (
      <div className="glass p-8 text-center">
        <i className="fa-solid fa-triangle-exclamation mb-3 text-3xl text-red-300"></i>
        <p className="font-semibold text-white">{error || 'โหลดสถานะระบบไม่สำเร็จ'}</p>
        <button type="button" onClick={loadSnapshot} className="btn-secondary mt-5">
          <i className="fa-solid fa-rotate-right"></i>
          ลองใหม่
        </button>
      </div>
    );
  }

  const dataCards = [
    {
      label: 'ออเดอร์ที่ archive แล้ว',
      value: snapshot.data.archived_orders,
      icon: 'fa-box-archive',
      tone: 'text-sky-200',
    },
    {
      label: 'สินค้าสต็อกหมด',
      value: snapshot.data.zero_stock_products,
      icon: 'fa-box-open',
      tone: 'text-amber-200',
    },
    {
      label: 'แจ้งเตือนที่ยังไม่อ่าน',
      value: snapshot.data.unread_notifications,
      icon: 'fa-bell',
      tone: 'text-light-moss',
    },
    {
      label: 'สลิปรอตรวจ',
      value: snapshot.data.pending_slips,
      icon: 'fa-file-invoice',
      tone: 'text-orange-200',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="glass p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-light-moss">Operations</p>
            <h2 className="mt-1 text-2xl font-bold text-white">บำรุงระบบ</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
              ตรวจสถานะระบบ ดูตัวนับความเรียบร้อย และล้าง cache สำคัญผ่าน admin 2FA
            </p>
          </div>
          <button type="button" onClick={loadSnapshot} className="btn-secondary">
            <i className="fa-solid fa-rotate-right"></i>
            รีเฟรช
          </button>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-white/55">สถานะระบบ</p>
          <p className="mt-2 text-2xl font-bold text-white">{snapshot.system.status}</p>
          <span className={`mt-4 inline-flex rounded-full border px-3 py-1 text-xs font-bold ${serviceTone(snapshot.system.db)}`}>
            DB: {snapshot.system.db}
          </span>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-white/55">Redis</p>
          <p className="mt-2 text-2xl font-bold text-white">{snapshot.system.redis}</p>
          <span className={`mt-4 inline-flex rounded-full border px-3 py-1 text-xs font-bold ${serviceTone(snapshot.system.redis)}`}>
            {snapshot.system.redis === 'ok' ? 'พร้อมใช้งาน' : 'optional degraded'}
          </span>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-white/55">Backend Version</p>
          <p className="mt-2 text-2xl font-bold text-white">v{snapshot.system.backend_version}</p>
          <p className="mt-4 text-xs text-white/45">อ่านจาก binary ที่ deploy อยู่</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm text-white/55">Uptime</p>
          <p className="mt-2 text-2xl font-bold text-white">{formatUptime(snapshot.system.uptime_seconds)}</p>
          <p className="mt-4 text-xs text-white/45">{formatNumber(snapshot.system.uptime_seconds)} วินาที</p>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="glass p-5">
          <h3 className="text-xl font-bold text-white">Data Integrity Counts</h3>
          <p className="mt-1 text-sm text-white/55">ตัวเลขรวมแบบไม่แสดงข้อมูลส่วนตัวลูกค้า</p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {dataCards.map((card) => (
              <div key={card.label} className="rounded-lg border border-white/10 bg-black/20 p-4">
                <i className={`fa-solid ${card.icon} text-xl ${card.tone}`}></i>
                <p className="mt-3 text-sm text-white/60">{card.label}</p>
                <p className="mt-1 text-3xl font-bold text-white">{formatNumber(card.value)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="glass p-5">
          <h3 className="text-xl font-bold text-white">ออเดอร์ตามสถานะ</h3>
          <p className="mt-1 text-sm text-white/55">ใช้ตรวจภาพรวมงานที่ค้างในแต่ละขั้น</p>

          <div className="mt-5 space-y-3">
            {snapshot.data.orders_by_status.length === 0 ? (
              <div className="rounded-lg border border-white/10 bg-black/20 p-5 text-center text-white/50">
                ยังไม่มีข้อมูลสถานะออเดอร์
              </div>
            ) : (
              snapshot.data.orders_by_status.map((item) => (
                <div key={item.status} className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-black/20 px-4 py-3">
                  <span className="text-sm font-semibold text-white">{statusLabel(item.status)}</span>
                  <span className="rounded-full border border-light-moss/30 bg-light-moss/10 px-3 py-1 text-sm font-bold text-light-moss">
                    {formatNumber(item.count)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="glass p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-xl font-bold text-white">Cache Management</h3>
            <p className="mt-1 text-sm text-white/55">
              ทุกคำสั่งผ่าน admin 2FA และบันทึก audit log โดยไม่แนบข้อมูลลูกค้า
            </p>
          </div>
          <span className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-bold ${serviceTone(snapshot.cache.redis)}`}>
            Redis: {snapshot.cache.redis}
          </span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {CACHE_ACTIONS.map((action) => {
            const busy = invalidating === action.cacheType;
            return (
              <div key={action.cacheType} className="rounded-lg border border-white/10 bg-black/20 p-5">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-light-moss/10 text-light-moss">
                  <i className={`fa-solid ${action.icon}`}></i>
                </div>
                <h4 className="font-bold text-white">{action.label}</h4>
                <p className="mt-2 text-sm leading-6 text-white/55">{action.description}</p>
                <button
                  type="button"
                  onClick={() => handleInvalidate(action.cacheType)}
                  disabled={invalidating !== null}
                  className="btn-primary mt-5 w-full"
                >
                  {busy ? <i className="fa-solid fa-circle-notch fa-spin"></i> : <i className="fa-solid fa-broom"></i>}
                  {busy ? 'กำลังล้าง...' : action.label}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="glass p-5">
        <h3 className="text-xl font-bold text-white">Quick Links</h3>
        <p className="mt-1 text-sm text-white/55">ลิงก์สำหรับตรวจระบบระหว่าง release หรือ incident</p>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {QUICK_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-white/10 bg-black/20 p-4 transition hover:border-light-moss/50 hover:bg-light-moss/10"
            >
              <i className={`fa-solid ${link.icon} text-lg text-light-moss`}></i>
              <p className="mt-3 font-bold text-white">{link.label}</p>
              <p className="mt-1 text-sm leading-6 text-white/55">{link.description}</p>
            </a>
          ))}

          {READY_URL ? (
            <a
              href={READY_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-white/10 bg-black/20 p-4 transition hover:border-light-moss/50 hover:bg-light-moss/10"
            >
              <i className="fa-solid fa-heart-pulse text-lg text-light-moss"></i>
              <p className="mt-3 font-bold text-white">/ready</p>
              <p className="mt-1 text-sm leading-6 text-white/55">Readiness check ของ backend</p>
            </a>
          ) : (
            <div className="rounded-lg border border-amber-300/20 bg-amber-400/10 p-4">
              <i className="fa-solid fa-triangle-exclamation text-lg text-amber-200"></i>
              <p className="mt-3 font-bold text-white">/ready</p>
              <p className="mt-1 text-sm leading-6 text-white/55">ต้องตั้ง NEXT_PUBLIC_API_URL ก่อนแสดงลิงก์นี้</p>
            </div>
          )}
        </div>

        <div className="mt-5 rounded-lg border border-white/10 bg-black/20 p-4 text-xs leading-6 text-white/50">
          Cache prefixes: {snapshot.cache.product_cache_prefix}, {snapshot.cache.order_cache_prefix}
        </div>
      </section>
    </div>
  );
}
