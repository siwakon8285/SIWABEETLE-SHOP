import { NotificationRepository } from '../../../domain/repositories/notificationRepository';
import { Notification } from '../../../domain/entities/notification';

export const getNotificationsUseCase = async (
  repo: NotificationRepository
): Promise<Notification[]> => {
  return repo.getNotifications();
};
