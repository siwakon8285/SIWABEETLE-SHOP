import { User } from '../../store/useAuthStore';

// Input types สำหรับ Auth operations
export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
}

// ผลลัพธ์จาก Auth operation
export interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
}
