import { LoginInput, RegisterInput, AuthResult } from '../entities/auth';
import { User } from '../../store/useAuthStore';

export interface AuthRepository {
  login(input: LoginInput): Promise<AuthResult>;
  register(input: RegisterInput): Promise<void>;
  logout(): Promise<void>;
  restoreSession(): Promise<User | null>;
}
