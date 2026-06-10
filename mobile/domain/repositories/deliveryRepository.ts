import { DeliveryInfo } from '../entities/delivery';

export interface DeliveryRepository {
  getDefaultAddress(): Promise<DeliveryInfo | null>;
}
