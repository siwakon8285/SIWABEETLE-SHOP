// ==========================================
// Wishlist API — Use Case: Manage Wishlist
// ==========================================

import type { WishlistItem } from '@/types';
import { apiFetch } from './client';

export async function fetchWishlist(): Promise<WishlistItem[]> {
  const res = await apiFetch<WishlistItem[]>('/api/v1/wishlist');
  return res.data || [];
}

export async function addToWishlist(productId: number): Promise<boolean> {
  const res = await apiFetch<WishlistItem>('/api/v1/wishlist', {
    method: 'POST',
    body: JSON.stringify({ product_id: productId }),
  });
  return res.success;
}

export async function removeFromWishlist(productId: number): Promise<boolean> {
  const res = await apiFetch<boolean>(`/api/v1/wishlist/${productId}`, {
    method: 'DELETE',
  });
  return res.success;
}
