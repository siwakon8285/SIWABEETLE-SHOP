// ==========================================
// Payment API — Use Case: Process Payment
// ==========================================

import { apiFetch } from './client';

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

export async function uploadPaymentSlip(orderId: string, slipImage: string): Promise<boolean> {
  const res = await apiFetch<unknown>(`/api/v1/orders/${orderId}/payment-slip`, {
    method: 'POST',
    body: JSON.stringify({ slip_image: slipImage }),
  });
  if (!res.success) {
    throw new Error(res.message || 'ส่งสลิปไม่สำเร็จ');
  }
  return true;
}
