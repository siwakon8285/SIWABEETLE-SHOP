// ==========================================
// Admin Product API — Use Case: CRUD Products
// ==========================================

import type { Product } from '@/types';
import { apiFetch } from '../client';

export async function adminUpdateStock(productId: number, stock: number): Promise<Product | null> {
  const res = await apiFetch<Product>(`/api/v1/admin/stock/${productId}`, {
    method: 'PUT',
    body: JSON.stringify({ stock }),
  });
  return res.data || null;
}

export async function adminCreateProduct(input: { name: string; category: string; price: number; image: string; stock: number; description: string; additional_info?: string }): Promise<Product | null> {
  const res = await apiFetch<Product>('/api/v1/admin/products', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data || null;
}

export async function adminUpdateProduct(productId: number, updates: Record<string, unknown>): Promise<Product | null> {
  const res = await apiFetch<Product>(`/api/v1/admin/products/${productId}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return res.data || null;
}

export async function adminDeleteProduct(productId: number): Promise<boolean> {
  const res = await apiFetch<boolean>(`/api/v1/admin/products/${productId}`, {
    method: 'DELETE',
  });
  return res.success;
}
