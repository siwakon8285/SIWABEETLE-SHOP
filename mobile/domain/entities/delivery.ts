export interface DeliveryInfo {
  id?: number;
  user_id?: string;
  label?: string;
  full_name: string;
  phone: string;
  address: string;
  note?: string;
  is_default?: boolean;
  created_at?: string;
  updated_at?: string;
}
