import { DeliveryRepository } from '../../domain/repositories/deliveryRepository';
import { DeliveryInfo } from '../../domain/entities/delivery';

export const getDefaultDeliveryUseCase = async (repository: DeliveryRepository): Promise<DeliveryInfo | null> => {
  return await repository.getDefaultAddress();
};
