import { DeliveryRepository, CreateDeliveryData } from '../../../domain/repositories/deliveryRepository';
import { DeliveryInfo } from '../../../domain/entities/delivery';

export const createOrUpdateDeliveryUseCase = async (repository: DeliveryRepository, data: CreateDeliveryData): Promise<DeliveryInfo> => {
  if (!data.full_name || data.full_name.trim() === '') {
    throw new Error('กรุณากรอกชื่อผู้รับ');
  }
  if (!data.phone || data.phone.trim() === '') {
    throw new Error('กรุณากรอกเบอร์โทรศัพท์');
  }
  if (!data.address || data.address.trim() === '') {
    throw new Error('กรุณากรอกที่อยู่');
  }

  return await repository.createOrUpdateDelivery(data);
};
