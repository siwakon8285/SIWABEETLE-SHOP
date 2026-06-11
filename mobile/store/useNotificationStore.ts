import { create } from 'zustand';
import { Notification } from '../domain/entities/notification';
import { notificationRepositoryImpl } from '../infrastructure/repositories/notificationRepositoryImpl';
import { getNotificationsUseCase } from '../application/use-cases/notifications/get-notifications';
import { markNotificationReadUseCase } from '../application/use-cases/notifications/mark-notification-read';
import { markAllNotificationsReadUseCase } from '../application/use-cases/notifications/mark-all-notifications-read';

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  fetchNotifications: () => Promise<void>;
  markRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
  clearNotifications: () => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  error: null,

  fetchNotifications: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await getNotificationsUseCase(notificationRepositoryImpl);
      const unreadCount = data.filter((n) => !n.is_read).length;
      set({ notifications: data, unreadCount, isLoading: false });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'ไม่สามารถโหลดการแจ้งเตือนได้';
      set({ error: message, isLoading: false });
    }
  },

  markRead: async (id: number) => {
    // Optimistic update
    const prev = get().notifications;
    const updated = prev.map((n) => (n.id === id ? { ...n, is_read: true } : n));
    set({
      notifications: updated,
      unreadCount: updated.filter((n) => !n.is_read).length,
    });

    try {
      await markNotificationReadUseCase(notificationRepositoryImpl, id);
    } catch {
      // Revert ถ้า API fail
      set({
        notifications: prev,
        unreadCount: prev.filter((n) => !n.is_read).length,
      });
    }
  },

  markAllRead: async () => {
    // Optimistic update
    const prev = get().notifications;
    const updated = prev.map((n) => ({ ...n, is_read: true }));
    set({ notifications: updated, unreadCount: 0 });

    try {
      await markAllNotificationsReadUseCase(notificationRepositoryImpl);
    } catch {
      // Revert ถ้า API fail
      set({
        notifications: prev,
        unreadCount: prev.filter((n) => !n.is_read).length,
      });
    }
  },

  clearNotifications: () => {
    set({ notifications: [], unreadCount: 0, isLoading: false, error: null });
  },
}));
