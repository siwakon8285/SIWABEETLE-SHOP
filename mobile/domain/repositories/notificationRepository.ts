import { Notification } from '../entities/notification';

export interface NotificationRepository {
  getNotifications(): Promise<Notification[]>;
  markAsRead(id: number): Promise<void>;
  markAllAsRead(): Promise<void>;
}
