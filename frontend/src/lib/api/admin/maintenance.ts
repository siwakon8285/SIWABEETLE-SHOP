import type {
  MaintenanceCacheInvalidation,
  MaintenanceCacheTarget,
  MaintenanceSnapshot,
} from '@/types';
import { apiFetch } from '../client';

export async function adminFetchMaintenanceSnapshot(): Promise<MaintenanceSnapshot | null> {
  const res = await apiFetch<MaintenanceSnapshot>('/api/v1/admin/maintenance');
  if (!res.success) {
    throw new Error(res.message || 'Failed to fetch maintenance snapshot');
  }
  return res.data || null;
}

export async function adminInvalidateMaintenanceCache(
  cacheType: MaintenanceCacheTarget,
): Promise<MaintenanceCacheInvalidation> {
  const res = await apiFetch<MaintenanceCacheInvalidation>(
    '/api/v1/admin/maintenance/cache/invalidate',
    {
      method: 'POST',
      body: JSON.stringify({ cache_type: cacheType }),
    },
  );
  if (!res.success || !res.data) {
    throw new Error(res.message || 'Failed to invalidate cache');
  }
  return res.data;
}
