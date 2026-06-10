import { AuthRepository } from '../../domain/repositories/authRepository';
import { LoginInput, RegisterInput, AuthResult } from '../../domain/entities/auth';
import { User } from '../../store/useAuthStore';
import { supabase } from '../supabase/client';
import { setSecureItem, deleteSecureItem } from '../storage/secureStorage';

// แปลง Supabase error เป็นภาษาไทยที่ user อ่านเข้าใจ
const getThaiErrorMessage = (errorMessage: string): string => {
  if (errorMessage.includes('Invalid login credentials')) {
    return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  }
  if (errorMessage.includes('Email not confirmed')) {
    return 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ';
  }
  if (errorMessage.includes('User already registered')) {
    return 'อีเมลนี้ถูกใช้งานแล้ว';
  }
  if (errorMessage.includes('Password should be at least')) {
    return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
  }
  if (errorMessage.includes('Unable to validate email')) {
    return 'รูปแบบอีเมลไม่ถูกต้อง';
  }
  return 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
};

export const authRepositoryImpl: AuthRepository = {
  login: async (input: LoginInput): Promise<AuthResult> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });

    if (error) {
      throw new Error(getThaiErrorMessage(error.message));
    }

    if (!data.session || !data.user) {
      throw new Error('ไม่สามารถเข้าสู่ระบบได้');
    }

    // บันทึก Token ลง SecureStore ทันที (ไม่ใช่ AsyncStorage, ไม่ใช่ Zustand)
    await setSecureItem('access_token', data.session.access_token);
    await setSecureItem('refresh_token', data.session.refresh_token);

    const user: User = {
      id: data.user.id,
      email: data.user.email ?? '',
      name: data.user.user_metadata?.username ?? data.user.user_metadata?.full_name,
      role: data.user.user_metadata?.role ?? 'user',
    };

    return {
      user,
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
    };
  },

  register: async (input: RegisterInput): Promise<void> => {
    const { error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          username: input.name,
        },
      },
    });

    if (error) {
      throw new Error(getThaiErrorMessage(error.message));
    }

    // ไม่ auto-login — user ต้องยืนยันอีเมลก่อน
  },

  logout: async (): Promise<void> => {
    // ลบ Token จาก SecureStore ก่อน (สำคัญ: ลบก่อนเรียก signOut)
    await deleteSecureItem('access_token');
    await deleteSecureItem('refresh_token');
    await supabase.auth.signOut();
  },

  restoreSession: async (): Promise<User | null> => {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        // ไม่มี session — ลบ token เก่าที่อาจค้างอยู่
        await deleteSecureItem('access_token');
        await deleteSecureItem('refresh_token');
        return null;
      }

      // Sync Token ล่าสุดลง SecureStore เพื่อให้ HTTP Client ใช้ได้
      await setSecureItem('access_token', data.session.access_token);
      await setSecureItem('refresh_token', data.session.refresh_token);

      const supabaseUser = data.session.user;
      return {
        id: supabaseUser.id,
        email: supabaseUser.email ?? '',
        name: supabaseUser.user_metadata?.username ?? supabaseUser.user_metadata?.full_name,
        role: supabaseUser.user_metadata?.role ?? 'user',
      };
    } catch {
      // Session restore ล้มเหลว — ล้าง token แล้วให้ user login ใหม่
      await deleteSecureItem('access_token');
      await deleteSecureItem('refresh_token');
      return null;
    }
  },
};
