import { OrderRepository } from '../../../domain/repositories/orderRepository';
import { Order } from '../../../domain/entities/order';

export const getOrdersUseCase = async (repository: OrderRepository): Promise<Order[]> => {
  return await repository.getOrders();
};
