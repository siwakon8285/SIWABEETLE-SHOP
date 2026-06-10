import { OrderRepository } from '../../domain/repositories/orderRepository';
import { Order } from '../../domain/entities/order';

export const getOrderUseCase = async (repository: OrderRepository, orderId: string): Promise<Order> => {
  return await repository.getOrder(orderId);
};
