// ==========================================
// Delivery API — Use Case: Manage Delivery Info
// ==========================================

import type { DeliveryInfo } from '@/types';
import { apiFetch } from './client';

export type DeliveryInfoPayload = Pick<DeliveryInfo, 'full_name' | 'phone' | 'address' | 'note'> & {
  id?: number;
  label?: string;
  is_default?: boolean;
};

export async function fetchDeliveryInfo(): Promise<DeliveryInfo | null> {
  const res = await apiFetch<DeliveryInfo | null>('/api/v1/delivery');
  return res.data || null;
}

export async function fetchDeliveryAddresses(): Promise<DeliveryInfo[]> {
  const res = await apiFetch<DeliveryInfo[]>('/api/v1/delivery/addresses');
  return res.data || [];
}

export async function upsertDeliveryInfo(data: DeliveryInfoPayload): Promise<{ success: boolean; data: DeliveryInfo | null; message?: string }> {
  const res = await apiFetch<DeliveryInfo>('/api/v1/delivery', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return { success: res.success, data: res.data || null, message: res.message };
}

export async function setDefaultDeliveryAddress(id: number): Promise<{ success: boolean; data: DeliveryInfo | null; message?: string }> {
  const res = await apiFetch<DeliveryInfo>(`/api/v1/delivery/addresses/${id}/default`, {
    method: 'PUT',
  });
  return { success: res.success, data: res.data || null, message: res.message };
}

export async function deleteDeliveryAddress(id: number): Promise<{ success: boolean; message?: string }> {
  const res = await apiFetch<null>(`/api/v1/delivery/addresses/${id}`, {
    method: 'DELETE',
  });
  return { success: res.success, message: res.message };
}
