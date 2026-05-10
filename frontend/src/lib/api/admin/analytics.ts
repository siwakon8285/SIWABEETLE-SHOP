// ==========================================
// Admin Analytics API — Use Case: View Analytics
// ==========================================

import type { Analytics } from '@/types';
import { apiFetch } from '../client';

export async function adminFetchAnalytics(): Promise<Analytics | null> {
  const res = await apiFetch<Analytics>('/api/v1/admin/analytics');
  if (!res.success) {
    throw new Error(res.message || 'Failed to fetch analytics');
  }
  return res.data || null;
}
