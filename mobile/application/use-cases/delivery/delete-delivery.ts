import { DeliveryRepository } from '../../../domain/repositories/deliveryRepository';

export const deleteDeliveryAddressUseCase = async (repository: DeliveryRepository, id: number): Promise<void> => {
  return await repository.deleteDeliveryAddress(id);
};
