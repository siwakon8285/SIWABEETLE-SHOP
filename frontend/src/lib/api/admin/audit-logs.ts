import type { AuditLog } from '@/types';
import { apiFetch } from '../client';

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 200;

function normalizeLimit(limit: number) {
  if (!Number.isInteger(limit) || limit <= 0) return DEFAULT_LIMIT;
  return Math.min(limit, MAX_LIMIT);
}

export async function adminFetchAuditLogs(limit = DEFAULT_LIMIT): Promise<AuditLog[]> {
  const safeLimit = normalizeLimit(limit);
  const res = await apiFetch<AuditLog[]>(`/api/v1/admin/audit-logs?limit=${safeLimit}`);
  if (!res.success) {
    throw new Error(res.message || 'Failed to fetch audit logs');
  }
  return res.data || [];
}
