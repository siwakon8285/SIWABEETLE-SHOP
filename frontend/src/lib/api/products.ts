// ==========================================
// Product API — Use Case: Browse Products
// ==========================================

import type { Product } from '@/types';
import { apiFetch } from './client';

export async function fetchProducts(category?: string): Promise<Product[]> {
  const query = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
  const res = await apiFetch<Product[]>(`/api/v1/products${query}`);
  if (!res.success) {
    console.error('Fetch products error:', res.message);
    return [];
  }
  return res.data || [];
}

export async function fetchProduct(id: number): Promise<Product | null> {
  const res = await apiFetch<Product>(`/api/v1/products/${id}`);
  if (!res.success) {
    console.error('Fetch product error:', res.message);
    return null;
  }
  return res.data || null;
}
