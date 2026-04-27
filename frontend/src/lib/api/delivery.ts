// ==========================================
// Delivery API — Use Case: Manage Delivery Info
// ==========================================

import type { DeliveryInfo } from '@/types';
import { apiFetch } from './client';

export async function fetchDeliveryInfo(): Promise<DeliveryInfo | null> {
  const res = await apiFetch<DeliveryInfo | null>('/api/v1/delivery');
  return res.data || null;
}

export async function upsertDeliveryInfo(data: Omit<DeliveryInfo, 'id' | 'user_id' | 'updated_at'>): Promise<{ success: boolean; data: DeliveryInfo | null; message?: string }> {
  const res = await apiFetch<DeliveryInfo>('/api/v1/delivery', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return { success: res.success, data: res.data || null, message: res.message };
}
