import { DeliveryInfo } from '../entities/delivery';

export type CreateDeliveryData = Omit<DeliveryInfo, 'user_id' | 'created_at' | 'updated_at'>;

export interface DeliveryRepository {
  getDefaultAddress(): Promise<DeliveryInfo | null>;
  getDeliveryAddresses(): Promise<DeliveryInfo[]>;
  createOrUpdateDelivery(data: CreateDeliveryData): Promise<DeliveryInfo>;
  setDefaultDelivery(id: number): Promise<DeliveryInfo>;
  deleteDeliveryAddress(id: number): Promise<void>;
}
