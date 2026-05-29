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
  archived_at?: string;
  archived_by?: string;
  archive_reason?: string;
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
  | 'pending_confirmation'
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
  carrier?: string;
  note?: string;
  payment_amount?: number;
  paid_at?: string;
  transfer_slip_url?: string;
  transfer_slip_view_url?: string;
  transfer_slip_uploaded_at?: string;
  payment_rejection_reason?: string;
  snapshot_name?: string;
  snapshot_phone?: string;
  snapshot_address?: string;
  snapshot_note?: string;
  archived_at?: string;
  archived_by?: string;
  archive_reason?: string;
  stock_restored_at?: string;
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
  label?: string;
  full_name: string;
  phone: string;
  address: string;
  note?: string;
  is_default?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface OrderDeliverySnapshot {
  full_name: string;
  phone: string;
  address: string;
  note?: string;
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
  revenue_trend: RevenueTrendPoint[];
  status_breakdown: OrderStatusBreakdown[];
  low_stock_products: LowStockProduct[];
  action_queue: AnalyticsActionQueue;
}

export interface TopProduct {
  name: string;
  qty: number;
  revenue: number;
}

export interface RevenueTrendPoint {
  date: string;
  orders: number;
  revenue: number;
}

export interface OrderStatusBreakdown {
  status: string;
  count: number;
}

export interface LowStockProduct {
  id: number;
  name: string;
  category: string;
  stock: number;
}

export interface AnalyticsActionQueue {
  pending_payment: number;
  pending_confirmation: number;
  preparing: number;
  low_stock: number;
}

export type MaintenanceCacheTarget = 'products' | 'orders';

export interface MaintenanceSystemStatus {
  status: string;
  db: string;
  redis: string;
  backend_version: string;
  uptime_seconds: number;
}

export interface MaintenanceDataCounts {
  orders_by_status: OrderStatusBreakdown[];
  archived_orders: number;
  zero_stock_products: number;
  unread_notifications: number;
  pending_slips: number;
}

export interface MaintenanceCacheStatus {
  redis: string;
  product_cache_prefix: string;
  order_cache_prefix: string;
}

export interface MaintenanceSnapshot {
  system: MaintenanceSystemStatus;
  data: MaintenanceDataCounts;
  cache: MaintenanceCacheStatus;
}

export interface MaintenanceCacheInvalidation {
  cache_type: MaintenanceCacheTarget;
  redis: string;
  invalidated_keys: number;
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
  pending_confirmation: 'รอตรวจสลิป',
  paid: 'ชำระเงินแล้ว',
  confirmed: 'ยืนยันการชำระเงินแล้ว',
  preparing: 'กำลังแพ็คสินค้า',
  shipped: 'จัดส่งพัสดุให้ขนส่งแล้ว',
  delivered: 'จัดส่งสำเร็จ',
  cancelled: 'ยกเลิก',
};

export const STATUS_COLORS: Record<OrderStatus, string> = {
  pending_payment: '#f59e0b',
  pending_confirmation: '#f97316',
  paid: '#14b8a6',
  confirmed: '#3b82f6',
  preparing: '#8b5cf6',
  shipped: '#06b6d4',
  delivered: '#22c55e',
  cancelled: '#ef4444',
};

export interface DeliveryAddress {
  id: number;
  user_id: string;
  full_name: string;
  phone: string;
  address_line1: string;
  address_line2?: string;
  province: string;
  district: string;
  subdistrict: string;
  postal_code: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminOrderDetails extends Order {
  items: OrderItem[];
  user?: Profile;
  delivery?: OrderDeliverySnapshot;
  transfer_slip_view_url?: string;
}

export interface AppNotification {
  id: string;
  user_id: string | null;
  title: string;
  message: string;
  order_id: string | null;
  is_read: boolean;
  created_at: string;
}

export type AuditLogDetails = Record<string, unknown>;

export interface AuditLog {
  id: string;
  admin_id: string;
  action: string;
  target_type: string;
  target_id: string;
  details?: AuditLogDetails | null;
  ip_address?: string | null;
  created_at?: string | null;
}
