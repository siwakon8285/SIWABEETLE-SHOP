// ==========================================
// Order API — Use Case: Manage Orders
// ==========================================

import type { Order } from '@/types';
import { apiFetch } from './client';

export async function createOrder(items: { product_id: number; quantity: number }[], note?: string): Promise<Order | null> {
  const res = await apiFetch<Order>('/api/v1/orders', {
    method: 'POST',
    body: JSON.stringify({ items, note }),
  });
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
