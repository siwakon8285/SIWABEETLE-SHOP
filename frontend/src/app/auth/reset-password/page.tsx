'use client';

import { useState } from 'react';
import { useToast } from '@/components/Toast';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      showToast('รหัสผ่านไม่ตรงกัน', 'error');
      return;
    }
    if (password.length < 6) {
      showToast('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', 'error');
      return;
    }

    setLoading(true);
    
    // Update user's password using Supabase Auth
    // Because the user clicked the recovery link, they are already authenticated with a recovery token.
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      showToast(error.message, 'error');
      setLoading(false);
    } else {
      showToast('เปลี่ยนรหัสผ่านสำเร็จแล้ว! กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่', 'success');
      // Force sign out to ensure security
      await supabase.auth.signOut();
      router.push('/auth/login');
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-5">
      <div className="glass max-w-[440px] w-full px-[35px] py-10">
        <h2 className="text-center text-[1.6rem] font-bold mb-[30px]">
          <i className="fa-solid fa-lock-open text-light-moss mr-[10px]"></i>
          ตั้งรหัสผ่านใหม่
        </h2>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="password">รหัสผ่านใหม่ <span className="required">*</span></label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                className="pr-[45px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-none text-white opacity-50 cursor-pointer text-[0.9rem]"
              >
                <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
              </button>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">ยืนยันรหัสผ่านใหม่ <span className="required">*</span></label>
            <input
              type={showPassword ? 'text' : 'password'}
              id="confirmPassword"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={6}
            />
          </div>

          <button type="submit" className="btn-primary w-full mt-[10px]" disabled={loading}>
            {loading ? <div className="spinner w-[18px] h-[18px]"></div> : 'บันทึกรหัสผ่านใหม่'}
          </button>
        </form>
      </div>
    </div>
  );
}
