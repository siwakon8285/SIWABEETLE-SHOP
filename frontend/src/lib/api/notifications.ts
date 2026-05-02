// ==========================================
// Notification API — Use Case: App & Stock Notifications
// ==========================================

import type { AppNotification } from '@/types';
import { apiFetch } from './client';

export async function fetchAppNotifications(): Promise<AppNotification[]> {
  const res = await apiFetch<AppNotification[]>('/api/v1/notifications');
  if (!res.success) {
    throw new Error(res.message || 'Failed to load notifications');
  }
  return res.data || [];
}

export async function markNotificationAsRead(id: string): Promise<boolean> {
  const res = await apiFetch<unknown>(`/api/v1/notifications/${id}/read`, {
    method: 'PUT',
  });
  if (!res.success) {
    throw new Error(res.message || 'Failed to mark notification as read');
  }
  return res.success;
}

export async function markAllNotificationsAsRead(): Promise<number> {
  const res = await apiFetch<number>('/api/v1/notifications/read-all', {
    method: 'PUT',
  });
  if (!res.success) {
    throw new Error(res.message || 'Failed to mark notifications as read');
  }
  return res.data || 0;
}

export async function subscribeStockNotification(email: string, productId: number): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/notifications/stock', {
    method: 'POST',
    body: JSON.stringify({ email, product_id: productId }),
  });
  return res.success;
}
