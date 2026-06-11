import { Notification } from '../../domain/entities/notification';
import { NotificationRepository } from '../../domain/repositories/notificationRepository';
import { apiClient } from '../http/client';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

export const notificationRepositoryImpl: NotificationRepository = {
  getNotifications: async (): Promise<Notification[]> => {
    try {
      const response = await apiClient.get<ApiResponse<Notification[]>>('/api/v1/notifications');
      if (response.data.success && response.data.data) {
        return response.data.data;
      }
      return [];
    } catch {
      throw new Error('ไม่สามารถโหลดการแจ้งเตือนได้');
    }
  },

  markAsRead: async (id: number): Promise<void> => {
    try {
      await apiClient.put(`/api/v1/notifications/${id}/read`);
    } catch {
      throw new Error('ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้');
    }
  },

  markAllAsRead: async (): Promise<void> => {
    try {
      await apiClient.put('/api/v1/notifications/read-all');
    } catch {
      throw new Error('ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้');
    }
  },
};
