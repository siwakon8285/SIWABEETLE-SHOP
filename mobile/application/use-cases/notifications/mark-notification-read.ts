import { NotificationRepository } from '../../../domain/repositories/notificationRepository';

export const markNotificationReadUseCase = async (
  repo: NotificationRepository,
  id: number
): Promise<void> => {
  return repo.markAsRead(id);
};
