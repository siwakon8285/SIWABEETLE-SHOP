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
  total: number;
  status: OrderStatus;
  items?: OrderItem[];
  created_at?: string;
}
