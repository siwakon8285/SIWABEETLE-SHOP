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

  getDeliveryAddresses: async (): Promise<DeliveryInfo[]> => {
    try {
      const response = await apiClient.get<{ success: boolean; data: DeliveryInfo[] }>('/api/v1/delivery/addresses');
      return response.data.data;
    } catch (error) {
      console.error('getDeliveryAddresses error:', error);
      throw new Error('ไม่สามารถโหลดรายการที่อยู่ได้');
    }
  },

  createOrUpdateDelivery: async (data): Promise<DeliveryInfo> => {
    try {
      const response = await apiClient.post<{ success: boolean; data: DeliveryInfo }>('/api/v1/delivery', data);
      return response.data.data;
    } catch (error) {
      console.error('createOrUpdateDelivery error:', error);
      throw new Error('ไม่สามารถบันทึกที่อยู่ได้');
    }
  },

  setDefaultDelivery: async (id: number): Promise<DeliveryInfo> => {
    try {
      const response = await apiClient.put<{ success: boolean; data: DeliveryInfo }>(`/api/v1/delivery/addresses/${id}/default`);
      return response.data.data;
    } catch (error) {
      console.error('setDefaultDelivery error:', error);
      throw new Error('ไม่สามารถตั้งค่าที่อยู่หลักได้');
    }
  },

  deleteDeliveryAddress: async (id: number): Promise<void> => {
    try {
      await apiClient.delete<{ success: boolean }>(`/api/v1/delivery/addresses/${id}`);
    } catch (error) {
      console.error('deleteDeliveryAddress error:', error);
      throw new Error('ไม่สามารถลบที่อยู่ได้');
    }
  }
};
