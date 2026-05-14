// ==========================================
// Admin Order API — Use Case: Manage Orders
// ==========================================

import type { Order, AdminOrderDetails } from '@/types';
import { apiFetch } from '../client';

export async function adminFetchOrders(): Promise<Order[]> {
  const res = await apiFetch<Order[]>('/api/v1/admin/orders');
  return res.data || [];
}

export async function adminGetOrder(orderId: string): Promise<AdminOrderDetails | null> {
  const res = await apiFetch<AdminOrderDetails>(`/api/v1/admin/orders/${orderId}`);
  return res.data || null;
}

export async function adminUpdateOrder(orderId: string, updates: { status?: string; tracking_number?: string; carrier?: string }): Promise<Order | null> {
  const res = await apiFetch<Order>(`/api/v1/admin/orders/${orderId}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return res.data || null;
}

export async function adminDeleteOrder(orderId: string): Promise<{ success: boolean; message?: string }> {
  const res = await apiFetch<boolean>(`/api/v1/admin/orders/${orderId}`, {
    method: 'DELETE',
  });
  return { success: res.success, message: res.message };
}

export async function adminReviewPaymentSlip(orderId: string, approved: boolean, rejectionReason?: string): Promise<Order | null> {
  const res = await apiFetch<Order>(`/api/v1/admin/orders/${orderId}/payment-review`, {
    method: 'PUT',
    body: JSON.stringify({ approved, rejection_reason: rejectionReason }),
  });
  return res.data || null;
}
