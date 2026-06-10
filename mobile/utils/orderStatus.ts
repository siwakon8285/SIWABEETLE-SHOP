import { OrderStatus } from '../domain/entities/order';

export const getOrderStatusText = (status: OrderStatus): string => {
  const mapping: Record<OrderStatus, string> = {
    pending_payment: 'รอชำระเงิน',
    pending_confirmation: 'รอตรวจสอบสลิป',
    paid: 'ชำระเงินแล้ว',
    preparing: 'กำลังเตรียมสินค้า',
    shipped: 'จัดส่งพัสดุให้ขนส่งแล้ว',
    delivered: 'จัดส่งสำเร็จ',
    confirmed: 'ยืนยันคำสั่งซื้อแล้ว',
    cancelled: 'ยกเลิก',
  };
  return mapping[status] || status;
};

export const getOrderStatusColor = (status: OrderStatus): string => {
  const mapping: Record<OrderStatus, string> = {
    pending_payment: '#f59e0b', // amber-500
    pending_confirmation: '#3b82f6', // blue-500
    paid: '#8bc34a', // light-moss
    preparing: '#8b5cf6', // violet-500
    shipped: '#10b981', // emerald-500
    delivered: '#059669', // emerald-600
    confirmed: '#8bc34a',
    cancelled: '#ef4444', // red-500
  };
  return mapping[status] || '#6b7280'; // gray-500
};
