import { Order } from '../entities/order';

export interface CreateOrderItem {
  product_id: number;
  quantity: number;
}

export interface OrderRepository {
  createOrder(items: CreateOrderItem[], idempotencyKey: string): Promise<Order>;
  getOrder(orderId: string): Promise<Order>;
  getOrders(): Promise<Order[]>;
}
