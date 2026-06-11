import { NotificationRepository } from '../../../domain/repositories/notificationRepository';

export const markAllNotificationsReadUseCase = async (
  repo: NotificationRepository
): Promise<void> => {
  return repo.markAllAsRead();
};
