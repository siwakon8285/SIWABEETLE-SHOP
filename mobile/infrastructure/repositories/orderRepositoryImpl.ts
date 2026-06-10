import { OrderRepository, CreateOrderItem } from '../../domain/repositories/orderRepository';
import { Order } from '../../domain/entities/order';
import { apiClient } from '../http/client';

export const orderRepositoryImpl: OrderRepository = {
  createOrder: async (items: CreateOrderItem[], idempotencyKey: string): Promise<Order> => {
    try {
      const response = await apiClient.post<{ success: boolean; data: Order }>('/api/v1/orders', {
        items,
      }, {
        headers: {
          'X-Idempotency-Key': idempotencyKey,
        }
      });
      return response.data.data;
    } catch (err: unknown) {
      console.error('createOrder error:', err);
      const error = err as { response?: { data?: { message?: string } } };
      const message = error.response?.data?.message || 'ไม่สามารถสร้างคำสั่งซื้อได้';
      throw new Error(message);
    }
  },

  getOrder: async (orderId: string): Promise<Order> => {
    try {
      const response = await apiClient.get<{ success: boolean; data: Order }>(`/api/v1/orders/${orderId}`);
      return response.data.data;
    } catch (err: unknown) {
      console.error('getOrder error:', err);
      throw new Error('ไม่สามารถโหลดข้อมูลคำสั่งซื้อได้');
    }
  },

  getOrders: async (): Promise<Order[]> => {
    try {
      const response = await apiClient.get<{ success: boolean; data: Order[] }>('/api/v1/orders');
      return response.data.data;
    } catch (err: unknown) {
      console.error('getOrders error:', err);
      throw new Error('ไม่สามารถโหลดประวัติคำสั่งซื้อได้');
    }
  }
};
