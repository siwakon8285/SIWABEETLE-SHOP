'use client';

import { useEffect, useState } from 'react';
import { adminFetchAnalytics } from '@/lib/api';
import { CATEGORY_LABELS, STATUS_LABELS, type Analytics, type OrderStatus } from '@/types';

function money(value: number) {
  return `${value.toLocaleString('th-TH')} บาท`;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('th-TH', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(`${date}T00:00:00`));
}

function statusLabel(status: string) {
  return STATUS_LABELS[status as OrderStatus] || status;
}

function categoryLabel(category: string) {
  return CATEGORY_LABELS[category] || category;
}

function csvCell(value: string | number) {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function downloadAnalyticsCsv(analytics: Analytics) {
  const rows = [
    ['section', 'label', 'orders_or_qty', 'revenue_or_stock'],
    ['summary', 'total_revenue', analytics.total_orders, analytics.total_revenue],
    ['summary', 'today_revenue', analytics.today_orders, analytics.today_revenue],
    ['summary', 'month_revenue', analytics.month_orders, analytics.month_revenue],
    ...analytics.revenue_trend.map((point) => [
      'daily_revenue',
      point.date,
      point.orders,
      point.revenue,
    ]),
    ...analytics.status_breakdown.map((status) => [
      'status_breakdown',
      statusLabel(status.status),
      status.count,
      '',
    ]),
    ...analytics.top_products.map((product) => [
      'top_product',
      product.name,
      product.qty,
      product.revenue,
    ]),
    ...analytics.low_stock_products.map((product) => [
      'low_stock',
      product.name,
      categoryLabel(product.category),
      product.stock,
    ]),
  ];

  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `siwabeetle-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await adminFetchAnalytics();
        if (!cancelled) {
          setAnalytics(data);
          setError(data ? null : 'โหลดข้อมูล Dashboard ไม่สำเร็จ');
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'โหลดข้อมูล Dashboard ไม่สำเร็จ');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="glass p-8 text-center text-white/60">
        <span className="spinner"></span>
      </div>
    );
  }

  if (!analytics || error) {
    return (
      <div className="glass p-8 text-center">
        <i className="fa-solid fa-triangle-exclamation mb-3 text-3xl text-red-300"></i>
        <p className="font-semibold">{error || 'โหลดข้อมูล Dashboard ไม่สำเร็จ'}</p>
      </div>
    );
  }

  const metrics = [
    { label: 'รายได้ทั้งหมด', value: money(analytics.total_revenue), meta: `${analytics.total_orders.toLocaleString('th-TH')} ออเดอร์`, icon: 'fa-sack-dollar' },
    { label: 'รายได้วันนี้', value: money(analytics.today_revenue), meta: `${analytics.today_orders.toLocaleString('th-TH')} ออเดอร์`, icon: 'fa-calendar-day' },
    { label: 'รายได้เดือนนี้', value: money(analytics.month_revenue), meta: `${analytics.month_orders.toLocaleString('th-TH')} ออเดอร์`, icon: 'fa-chart-simple' },
  ];

  const queueItems = [
    { label: 'รอชำระเงิน', value: analytics.action_queue.pending_payment, icon: 'fa-wallet', tone: 'text-amber-300' },
    { label: 'รอตรวจสลิป', value: analytics.action_queue.pending_confirmation, icon: 'fa-file-invoice', tone: 'text-orange-300' },
    { label: 'รอจัดส่ง', value: analytics.action_queue.preparing, icon: 'fa-box-open', tone: 'text-sky-300' },
    { label: 'สินค้าใกล้หมด', value: analytics.action_queue.low_stock, icon: 'fa-triangle-exclamation', tone: 'text-red-300' },
  ];

  const maxRevenue = Math.max(1, ...analytics.revenue_trend.map((point) => point.revenue));
  const maxStatusCount = Math.max(1, ...analytics.status_breakdown.map((status) => status.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-white/55">ยอดขาย ออเดอร์ สต็อก และงานที่ต้องดูแล</p>
        </div>
        <button
          type="button"
          onClick={() => downloadAnalyticsCsv(analytics)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-light-moss/35 bg-light-moss/10 px-4 py-2 text-sm font-bold text-light-moss transition hover:bg-light-moss/20"
        >
          <i className="fa-solid fa-file-export"></i>
          Export CSV
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-lg border border-light-moss/15 bg-black/20 p-5">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-light-moss/10 text-light-moss">
              <i className={`fa-solid ${metric.icon}`}></i>
            </div>
            <p className="text-sm text-white/55">{metric.label}</p>
            <p className="mt-1 text-2xl font-bold text-white">{metric.value}</p>
            <p className="mt-2 text-xs font-semibold text-dappled-gold">{metric.meta}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {queueItems.map((item) => (
          <div key={item.label} className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
            <div className={`mb-3 text-xl ${item.tone}`}>
              <i className={`fa-solid ${item.icon}`}></i>
            </div>
            <p className="text-sm text-white/60">{item.label}</p>
            <p className="mt-1 text-3xl font-bold text-white">{item.value.toLocaleString('th-TH')}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <section className="glass p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">รายได้ 7 วันล่าสุด</h2>
            <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/55">
              รวมตามวันที่สร้างออเดอร์
            </span>
          </div>
          {analytics.revenue_trend.length === 0 ? (
            <p className="rounded-lg border border-white/10 bg-white/[0.03] p-5 text-center text-white/50">ยังไม่มีข้อมูลรายได้</p>
          ) : (
            <div className="grid min-h-64 grid-cols-7 items-end gap-2">
              {analytics.revenue_trend.map((point) => {
                const height = Math.max(8, (point.revenue / maxRevenue) * 100);
                return (
                  <div key={point.date} className="flex h-full min-w-0 flex-col justify-end gap-2">
                    <div className="text-center text-[11px] font-bold text-dappled-gold">
                      {point.revenue > 0 ? point.revenue.toLocaleString('th-TH') : '-'}
                    </div>
                    <div className="flex h-40 items-end rounded-lg bg-black/20 p-1">
                      <div
                        className="w-full rounded-md bg-gradient-to-t from-light-moss to-dappled-gold"
                        style={{ height: `${height}%` }}
                        aria-label={`${point.date} revenue ${point.revenue}`}
                      />
                    </div>
                    <div className="text-center text-[11px] text-white/55">{formatDate(point.date)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="glass p-5">
          <h2 className="mb-5 text-xl font-bold">สถานะออเดอร์</h2>
          {analytics.status_breakdown.length === 0 ? (
            <p className="rounded-lg border border-white/10 bg-white/[0.03] p-5 text-center text-white/50">ยังไม่มีข้อมูลสถานะ</p>
          ) : (
            <div className="space-y-4">
              {analytics.status_breakdown.map((item) => {
                const width = Math.max(6, (item.count / maxStatusCount) * 100);
                return (
                  <div key={item.status}>
                    <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-white">{statusLabel(item.status)}</span>
                      <span className="text-dappled-gold">{item.count.toLocaleString('th-TH')}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-light-moss"
                        style={{ width: `${width}%` }}
                        aria-label={`${statusLabel(item.status)} ${item.count}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="glass p-5">
          <h2 className="mb-4 text-xl font-bold">สินค้าขายดี</h2>
          {analytics.top_products.length === 0 ? (
            <p className="rounded-lg border border-white/10 bg-white/[0.03] p-5 text-center text-white/50">ยังไม่มีข้อมูลสินค้า</p>
          ) : (
            <div className="space-y-3">
              {analytics.top_products.map((product, index) => (
                <div key={`${product.name}-${index}`} className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.03] p-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{index + 1}. {product.name}</p>
                    <p className="text-sm text-white/50">ขายแล้ว {product.qty.toLocaleString('th-TH')} ชิ้น</p>
                  </div>
                  <p className="shrink-0 font-bold text-dappled-gold">{money(product.revenue)}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="glass p-5">
          <h2 className="mb-4 text-xl font-bold">สินค้าใกล้หมด</h2>
          {analytics.low_stock_products.length === 0 ? (
            <p className="rounded-lg border border-white/10 bg-white/[0.03] p-5 text-center text-white/50">ยังไม่มีสินค้าใกล้หมด</p>
          ) : (
            <div className="space-y-3">
              {analytics.low_stock_products.map((product) => (
                <div key={product.id} className="flex items-center justify-between gap-4 rounded-lg border border-red-300/20 bg-red-950/20 p-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{product.name}</p>
                    <p className="text-sm text-white/50">{categoryLabel(product.category)}</p>
                  </div>
                  <p className="shrink-0 rounded-full border border-red-300/30 px-3 py-1 text-sm font-bold text-red-200">
                    {product.stock.toLocaleString('th-TH')} ชิ้น
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
