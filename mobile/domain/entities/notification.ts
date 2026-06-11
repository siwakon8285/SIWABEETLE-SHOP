export interface Notification {
  id: number;
  user_id: string | null;
  title: string;
  message: string;
  order_id: string | null;
  is_read: boolean;
  created_at: string;
}
