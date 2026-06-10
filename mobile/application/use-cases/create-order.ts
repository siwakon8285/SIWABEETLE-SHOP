import { OrderRepository, CreateOrderItem } from '../../domain/repositories/orderRepository';
import { Order } from '../../domain/entities/order';

export const createOrderUseCase = async (
  repository: OrderRepository, 
  items: CreateOrderItem[], 
  idempotencyKey: string
): Promise<Order> => {
  return await repository.createOrder(items, idempotencyKey);
};
