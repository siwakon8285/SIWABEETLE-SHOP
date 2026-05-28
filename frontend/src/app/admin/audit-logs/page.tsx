'use client';

import { useEffect, useMemo, useState } from 'react';
import type { AuditLog, AuditLogDetails } from '@/types';
import { adminFetchAuditLogs } from '@/lib/api';
import {
  getAuditActionLabel,
  getAuditDetailKeyLabel,
  getAuditDetailValueDisplay,
  getAuditLogSearchText,
  getAuditTargetTypeLabel,
} from '@/lib/admin-audit-log-display';

const SENSITIVE_DETAIL_PARTS = [
  'address',
  'password',
  'payment',
  'phone',
  'secret',
  'slip',
  'token',
  'totp',
];

function formatDate(value?: string | null) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function isSensitiveKey(key: string) {
  const normalized = key.toLowerCase();
  return SENSITIVE_DETAIL_PARTS.some((part) => normalized.includes(part));
}

function valueToDisplay(value: unknown) {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '[object]';
}

function getSafeDetailEntries(details?: AuditLogDetails | null) {
  if (!details) return [];

  return Object.entries(details).map(([key, value]) => ({
    key,
    value: isSensitiveKey(key) ? '[redacted]' : valueToDisplay(value),
  }));
}

function getActionTone(action: string) {
  const normalized = action.toLowerCase();
  if (normalized.includes('delete') || normalized.includes('reject')) {
    return 'border-red-400/30 bg-red-500/10 text-red-200';
  }
  if (normalized.includes('update') || normalized.includes('stock')) {
    return 'border-amber-300/30 bg-amber-400/10 text-amber-100';
  }
  if (normalized.includes('create') || normalized.includes('approve')) {
    return 'border-emerald-300/30 bg-emerald-400/10 text-emerald-100';
  }
  return 'border-white/15 bg-white/10 text-white/75';
}

function matchesLog(log: AuditLog, search: string, action: string) {
  const normalizedSearch = search.trim().toLowerCase();
  const text = getAuditLogSearchText(log);

  return (!action || log.action === action) && (!normalizedSearch || text.includes(normalizedSearch));
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');

  useEffect(() => {
    let active = true;

    async function loadAuditLogs() {
      setLoading(true);
      setError('');

      try {
        const data = await adminFetchAuditLogs(150);
        if (active) setLogs(data);
      } catch {
        if (active) setError('โหลด Audit Logs ไม่สำเร็จ');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAuditLogs();

    return () => {
      active = false;
    };
  }, []);

  const actions = useMemo(
    () => Array.from(new Set(logs.map((log) => log.action))).sort(),
    [logs],
  );

  const filteredLogs = useMemo(
    () => logs.filter((log) => matchesLog(log, search, action)),
    [logs, search, action],
  );

  const riskyActionCount = useMemo(
    () =>
      logs.filter((log) => {
        const normalized = log.action.toLowerCase();
        return normalized.includes('delete') || normalized.includes('reject');
      }).length,
    [logs],
  );

  return (
    <div className="space-y-6">
      <section className="glass p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-light-moss">ความปลอดภัยและการตรวจสอบ</p>
            <h2 className="mt-1 text-2xl font-bold text-white">บันทึกกิจกรรมผู้ดูแล</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
              ตรวจสอบกิจกรรม admin endpoint ที่สำคัญ พร้อมซ่อนรายละเอียดที่อาจเป็นข้อมูลอ่อนไหวก่อนแสดงผล
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="text-xs text-white/50">ทั้งหมด</p>
              <p className="text-xl font-bold text-white">{logs.length}</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="text-xs text-white/50">ประเภท</p>
              <p className="text-xl font-bold text-light-moss">{actions.length}</p>
            </div>
            <div className="rounded-lg border border-red-300/20 bg-red-500/10 p-3">
              <p className="text-xs text-red-100/70">ความเสี่ยง</p>
              <p className="text-xl font-bold text-red-100">{riskyActionCount}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="glass p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <label className="relative block">
            <i className="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-white/35"></i>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ค้นหากิจกรรม, เป้าหมาย, admin id..."
              className="w-full rounded-lg border border-white/10 bg-black/25 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-light-moss/60"
            />
          </label>

          <select
            value={action}
            onChange={(event) => setAction(event.target.value)}
            className="rounded-lg border border-white/10 bg-black/25 px-4 py-3 text-sm text-white outline-none transition focus:border-light-moss/60"
          >
            <option value="">ทุกกิจกรรม</option>
            {actions.map((item) => (
              <option key={item} value={item}>
                {getAuditActionLabel(item)}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="glass overflow-hidden">
        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-light-moss">
            <i className="fa-solid fa-circle-notch fa-spin text-2xl"></i>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-200">{error}</div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-white/55">ไม่พบ audit log ตามเงื่อนไข</div>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredLogs.map((log) => {
              const details = getSafeDetailEntries(log.details);

              return (
                <article key={log.id} className="p-4 transition hover:bg-white/[0.03]">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${getActionTone(log.action)}`}>
                          {getAuditActionLabel(log.action)}
                        </span>
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/65">
                          {getAuditTargetTypeLabel(log.target_type)}
                        </span>
                      </div>
                      <p className="mt-3 break-all text-sm font-semibold text-white">
                        เป้าหมาย: <span className="text-white/70">{log.target_id}</span>
                      </p>
                      <p className="mt-1 break-all text-xs text-white/45">ผู้ดูแล: {log.admin_id}</p>
                    </div>

                    <div className="shrink-0 text-left text-xs text-white/50 lg:text-right">
                      <p>{formatDate(log.created_at)}</p>
                      {log.ip_address ? <p className="mt-1">IP: {log.ip_address}</p> : null}
                    </div>
                  </div>

                  {details.length > 0 ? (
                    <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                      {details.map((detail) => (
                        <div key={`${log.id}-${detail.key}`} className="rounded-lg border border-white/10 bg-black/20 px-3 py-2">
                          <p className="text-xs font-semibold text-light-moss">{getAuditDetailKeyLabel(detail.key)}</p>
                          <p className="mt-1 break-all text-sm text-white/70">
                            {getAuditDetailValueDisplay(detail.key, detail.value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
