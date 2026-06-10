export interface Profile {
  id: string;
  username: string;
  email?: string;
  avatar?: string;
  role?: string;
  totp_enabled?: boolean;
  created_at?: string;
  updated_at?: string;
}
