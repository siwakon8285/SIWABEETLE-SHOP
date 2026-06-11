import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
  duration: number;
}

interface ToastState {
  toasts: ToastItem[];
  showToast: (params: { type: ToastType; message: string; duration?: number }) => void;
  dismissToast: (id: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],

  showToast: ({ type, message, duration = 3000 }) => {
    const id = nextId++;
    const toast: ToastItem = { id, type, message, duration };

    // จำกัด queue ไม่เกิน 3 ตัว เพื่อไม่ให้ spam เต็มจอ
    const current = get().toasts;
    const limited = current.length >= 3 ? current.slice(1) : current;

    set({ toasts: [...limited, toast] });

    // Auto-dismiss
    setTimeout(() => {
      get().dismissToast(id);
    }, duration);
  },

  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
}));
