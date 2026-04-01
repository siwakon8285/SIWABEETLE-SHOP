// ==========================================
// TypeScript Types for Siwabeetle Shop
// ==========================================

export interface Product {
  id: number;
  name: string;
  category: 'adult' | 'larva' | 'set' | 'accessory';
  price: number;
  image: string;
  stock: number;
  description?: string;
  additional_info?: string;
  is_featured?: boolean;
  is_new?: boolean;
  is_bestseller?: boolean;
  gallery_images?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface Profile {
  id: string;
  username: string;
  email?: string;
  avatar?: string;
  role?: string;
  totp_enabled?: boolean;
  created_at?: string;
  updated_at?: string;
}

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface Order {
  id: string;
  order_id: string;
  user_id?: string;
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  tracking_number?: string;
  note?: string;
  omise_charge_id?: string;
  omise_qr_image_url?: string;
  payment_amount?: number;
  paid_at?: string;
  created_at?: string;
  updated_at?: string;
  items?: OrderItem[];
}

export interface OrderItem {
  id: number;
  order_id: string;
  product_id: number;
  product_name: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface DeliveryInfo {
  id?: number;
  user_id?: string;
  full_name: string;
  phone: string;
  address: string;
  note?: string;
  updated_at?: string;
}

export interface WishlistItem {
  id: number;
  user_id: string;
  product_id: number;
  created_at?: string;
}

export interface CartItem {
  product: Product;
  qty: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

export interface Analytics {
  total_revenue: number;
  today_revenue: number;
  month_revenue: number;
  total_orders: number;
  today_orders: number;
  month_orders: number;
  top_products: TopProduct[];
}

export interface TopProduct {
  name: string;
  qty: number;
  revenue: number;
}

export const CATEGORY_LABELS: Record<string, string> = {
  all: 'ทั้งหมด',
  adult: 'เต็มวัย',
  larva: 'ตัวอ่อน',
  set: 'ชุดเซ็ต',
  accessory: 'อุปกรณ์',
};

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'รอชำระเงิน',
  paid: 'ชำระเงินแล้ว',
  confirmed: 'ยืนยันแล้ว',
  preparing: 'กำลังเตรียมจัดส่ง',
  shipped: 'จัดส่งแล้ว',
  delivered: 'ได้รับสินค้า',
  cancelled: 'ยกเลิก',
};

export const STATUS_COLORS: Record<OrderStatus, string> = {
  pending_payment: '#f59e0b',
  paid: '#14b8a6',
  confirmed: '#3b82f6',
  preparing: '#8b5cf6',
  shipped: '#06b6d4',
  delivered: '#22c55e',
  cancelled: '#ef4444',
};
