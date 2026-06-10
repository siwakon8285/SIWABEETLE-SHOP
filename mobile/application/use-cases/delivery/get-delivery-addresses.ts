import { DeliveryRepository } from '../../../domain/repositories/deliveryRepository';
import { DeliveryInfo } from '../../../domain/entities/delivery';

export const getDeliveryAddressesUseCase = async (repository: DeliveryRepository): Promise<DeliveryInfo[]> => {
  return await repository.getDeliveryAddresses();
};
