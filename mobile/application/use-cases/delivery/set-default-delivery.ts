import { DeliveryRepository } from '../../../domain/repositories/deliveryRepository';
import { DeliveryInfo } from '../../../domain/entities/delivery';

export const setDefaultDeliveryUseCase = async (repository: DeliveryRepository, id: number): Promise<DeliveryInfo> => {
  return await repository.setDefaultDelivery(id);
};
