import type { ApiResponse, Product, Order, DeliveryInfo, WishlistItem, Profile, Analytics, AdminOrderDetails, AppNotification } from '@/types';
import { supabase } from './supabase';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
let adminTotpSessionCode: { code: string; expiresAt: number } | null = null;

function getAdminTotpCode(): string | null {
  if (!adminTotpSessionCode) return null;
  if (Date.now() >= adminTotpSessionCode.expiresAt) {
    adminTotpSessionCode = null;
    return null;
  }
  return adminTotpSessionCode.code;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  if (typeof window !== 'undefined') {
    const totpCode = getAdminTotpCode();
    if (totpCode) {
      headers['X-TOTP-Code'] = totpCode;
    }
  }

  return headers;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const headers = await getAuthHeaders();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { ...headers, ...(options.headers as Record<string, string> || {}) },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Network request failed';
    return { success: false, message };
  }

  if (res.status === 401 && path.startsWith('/api/v1/admin') && !path.includes('/2fa')) {
    if (typeof window !== 'undefined') {
      const code = await new Promise<string | null>(resolve => {
        setTimeout(() => {
          resolve(window.prompt('การเข้าถึงถูกปฏิเสธ (401) หากคุณเปิด 2FA กรุณากรอกรหัส Authenticator 6 หลัก:'));
        }, 100);
      });
      
      if (code && code.length === 6) {
        adminTotpSessionCode = {
          code,
          expiresAt: Date.now() + 60_000,
        };
        const retryHeaders = await getAuthHeaders();
        let retryRes: Response;
        try {
          retryRes = await fetch(`${API_URL}${path}`, {
            ...options,
            headers: { ...retryHeaders, ...(options.headers as Record<string, string> || {}) },
          });
          } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Network request failed';
          return { success: false, message };
        }
        if (!retryRes.ok) {
          adminTotpSessionCode = null;
          let text = '';
          try { text = await retryRes.text(); } catch { /* ignore */ }
          return { success: false, message: text || `Error ${retryRes.status}` };
        }
        try {
          return await retryRes.json();
        } catch {
          let text = '';
          try { text = await retryRes.text(); } catch { /* ignore */ }
          return { success: false, message: text || `Invalid JSON response (${retryRes.status})` };
        }
      }
    }
  }

  if (!res.ok) {
    let text = '';
    try { text = await res.text(); } catch { /* ignore */ }
    return { success: false, message: text || `Error ${res.status}` };
  }

  try {
    return await res.json();
  } catch {
    let text = '';
    try { text = await res.text(); } catch { /* ignore */ }
    return { success: false, message: text || `Invalid JSON response (${res.status})` };
  }
}

// ==========================================
// Product API
// ==========================================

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

// ==========================================
// Order API
// ==========================================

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

// ==========================================
// Payment API
// ==========================================

export async function generatePromptPayQR(orderId: string): Promise<{ order_id: string; qr_payload: string; amount: number } | null> {
  const res = await apiFetch<{ order_id: string; qr_payload: string; amount: number }>('/api/v1/payment/promptpay', {
    method: 'POST',
    body: JSON.stringify({ order_id: orderId }),
  });
  return res.data || null;
}

export async function confirmTransfer(orderId: string): Promise<boolean> {
  const res = await apiFetch<unknown>(`/api/v1/orders/${orderId}/confirm-transfer`, {
    method: 'POST',
  });
  return res.success;
}

// ==========================================
// Delivery API
// ==========================================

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

// ==========================================
// Wishlist API
// ==========================================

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

// ==========================================
// Profile API
// ==========================================

export async function fetchProfile(): Promise<Profile | null> {
  const res = await apiFetch<Profile>('/api/v1/profile');
  return res.data || null;
}

export async function updateProfile(data: { username?: string; avatar?: string }): Promise<Profile | null> {
  const res = await apiFetch<Profile>('/api/v1/profile', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return res.data || null;
}

// ==========================================
// Stock Notification API
// ==========================================

export async function subscribeStockNotification(email: string, productId: number): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/notifications/stock', {
    method: 'POST',
    body: JSON.stringify({ email, product_id: productId }),
  });
  return res.success;
}

// ==========================================
// Admin API
// ==========================================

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

export async function adminGetOrder(orderId: string): Promise<AdminOrderDetails | null> {
  const res = await apiFetch<AdminOrderDetails>(`/api/v1/admin/orders/${orderId}`);
  return res.data || null;
}

export async function adminDeleteOrder(orderId: string): Promise<boolean> {
  const res = await apiFetch<boolean>(`/api/v1/admin/orders/${orderId}`, {
    method: 'DELETE',
  });
  return res.success;
}

export async function adminFetchOrders(): Promise<Order[]> {
  const res = await apiFetch<Order[]>('/api/v1/admin/orders');
  return res.data || [];
}

export async function adminUpdateOrder(orderId: string, updates: { status?: string; tracking_number?: string; carrier?: string }): Promise<Order | null> {
  const res = await apiFetch<Order>(`/api/v1/admin/orders/${orderId}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return res.data || null;
}

export async function adminFetchAnalytics(): Promise<Analytics | null> {
  const res = await apiFetch<Analytics>('/api/v1/admin/analytics');
  return res.data || null;
}

export async function admin2FASetup(totpCode?: string): Promise<{ qr_base64: string; secret: string } | null> {
  const extraHeaders: Record<string, string> = {};
  if (totpCode) {
    extraHeaders['X-TOTP-Code'] = totpCode;
  }
  const res = await apiFetch<{ qr_base64: string; secret: string }>('/api/v1/admin/2fa/setup', {
    method: 'POST',
    headers: extraHeaders,
  });
  return res.data || null;
}

export async function admin2FAVerify(code: string): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/admin/2fa/verify', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
  return res.success;
}

// ตรวจสอบรหัส 2FA โดยไม่เปลี่ยนสถานะ — ใช้เป็น Gate ก่อนเข้าเมนูแอดมิน
export async function admin2FACheck(code: string): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/admin/2fa/check', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
  return res.success;
}

// ล้าง 2FA Session ใน Redis (ใช้ตอน logout)
export async function admin2FALogout(): Promise<boolean> {
  const res = await apiFetch<boolean>('/api/v1/admin/2fa/logout', {
    method: 'POST',
  });
  return res.success;
}

// ==========================================
// App Notification API
// ==========================================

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
