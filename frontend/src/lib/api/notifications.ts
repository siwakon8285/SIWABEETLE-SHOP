// ==========================================
// Notification API — Use Case: App & Stock Notifications
// ==========================================

import type { AppNotification } from '@/types';
import { apiFetch } from './client';

export async function fetchAppNotifications(): Promise<AppNotification[]> {
  const res = await apiFetch<AppNotification[]>('/api/v1/notifications');
  return res.data || [];
}

export async function markNotificationAsRead(id: string): Promise<boolean> {
  const res = await apiFetch<unknown>(`/api/v1/notifications/${id}/read`, {
    method: 'PUT',
  });
  return res.success;
}

export async function subscribeStockNotification(email: string, productId: number): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/notifications/stock', {
    method: 'POST',
    body: JSON.stringify({ email, product_id: productId }),
  });
  return res.success;
}
