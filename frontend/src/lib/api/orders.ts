// ==========================================
// Order API — Use Case: Manage Orders
// ==========================================

import type { Order } from '@/types';
import { apiFetch } from './client';

export async function createOrder(
  items: { product_id: number; quantity: number }[],
  note?: string,
  options: { expectedTotal?: number; idempotencyKey?: string } = {},
): Promise<Order | null> {
  const headers: Record<string, string> = {};
  if (options.idempotencyKey) {
    headers['X-Idempotency-Key'] = options.idempotencyKey;
  }

  const res = await apiFetch<Order>('/api/v1/orders', {
    method: 'POST',
    headers,
    body: JSON.stringify({ items, note, expected_total: options.expectedTotal }),
  });
  if (!res.success) {
    throw new Error(res.message || 'ไม่สามารถสร้างคำสั่งซื้อได้');
  }
  return res.data || null;
}

export async function fetchOrders(): Promise<Order[]> {
  const res = await apiFetch<Order[]>('/api/v1/orders');
  return res.data || [];
}

export async function fetchOrder(orderId: string): Promise<Order | null> {
  const res = await apiFetch<Order>(`/api/v1/orders/${orderId}`);
  return res.data || null;
}
