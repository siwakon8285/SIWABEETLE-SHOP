'use client';

import { useEffect, useState } from 'react';
import { adminFetchAnalytics } from '@/lib/api';
import type { Analytics } from '@/types';

function money(value: number) {
  return `${value.toLocaleString('th-TH')} บาท`;
}

export default function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const data = await adminFetchAnalytics();
      if (!cancelled) {
        setAnalytics(data);
        setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return <div className="glass p-8 text-center text-white/60"><span className="spinner"></span></div>;
  }

  if (!analytics) {
    return (
      <div className="glass p-8 text-center">
        <i className="fa-solid fa-triangle-exclamation mb-3 text-3xl text-red-300"></i>
        <p className="font-semibold">โหลดข้อมูล Dashboard ไม่สำเร็จ</p>
      </div>
    );
  }

  const metrics = [
    { label: 'รายได้ทั้งหมด', value: money(analytics.total_revenue), icon: 'fa-sack-dollar' },
    { label: 'รายได้วันนี้', value: money(analytics.today_revenue), icon: 'fa-calendar-day' },
    { label: 'รายได้เดือนนี้', value: money(analytics.month_revenue), icon: 'fa-chart-simple' },
    { label: 'ออเดอร์ทั้งหมด', value: analytics.total_orders.toLocaleString('th-TH'), icon: 'fa-receipt' },
    { label: 'ออเดอร์วันนี้', value: analytics.today_orders.toLocaleString('th-TH'), icon: 'fa-clock' },
    { label: 'ออเดอร์เดือนนี้', value: analytics.month_orders.toLocaleString('th-TH'), icon: 'fa-calendar-check' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-lg border border-light-moss/15 bg-black/20 p-5">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-light-moss/10 text-light-moss">
              <i className={`fa-solid ${metric.icon}`}></i>
            </div>
            <p className="text-sm text-white/55">{metric.label}</p>
            <p className="mt-1 text-2xl font-bold text-white">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="glass p-5">
        <h2 className="mb-4 text-xl font-bold">สินค้าขายดี</h2>
        {analytics.top_products.length === 0 ? (
          <p className="rounded-lg border border-white/10 bg-white/[0.03] p-5 text-center text-white/50">ยังไม่มีข้อมูลสินค้า</p>
        ) : (
          <div className="space-y-3">
            {analytics.top_products.map((product, index) => (
              <div key={`${product.name}-${index}`} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] p-4">
                <div>
                  <p className="font-semibold text-white">{index + 1}. {product.name}</p>
                  <p className="text-sm text-white/50">ขายแล้ว {product.qty.toLocaleString('th-TH')} ชิ้น</p>
                </div>
                <p className="font-bold text-dappled-gold">{money(product.revenue)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
