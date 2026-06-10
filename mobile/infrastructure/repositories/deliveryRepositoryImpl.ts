import { DeliveryRepository } from '../../domain/repositories/deliveryRepository';
import { DeliveryInfo } from '../../domain/entities/delivery';
import { apiClient } from '../http/client';

export const deliveryRepositoryImpl: DeliveryRepository = {
  getDefaultAddress: async (): Promise<DeliveryInfo | null> => {
    try {
      // According to backend, GET /api/v1/delivery returns the default delivery info
      const response = await apiClient.get<{ success: boolean; data: DeliveryInfo }>('/api/v1/delivery');
      return response.data.data;
    } catch (error) {
      console.error('getDefaultAddress error:', error);
      return null;
    }
  },
};
