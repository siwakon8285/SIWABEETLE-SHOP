export type OrderStatus =
  | 'pending_payment'
  | 'pending_confirmation'
  | 'paid'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  id: number;
  product_id: number;
  product_name: string;
  price: number;
  quantity: number;
  subtotal: number;
}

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
