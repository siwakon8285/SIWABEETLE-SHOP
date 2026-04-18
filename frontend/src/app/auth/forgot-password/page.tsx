'use client';

import { useState } from 'react';
import { useToast } from '@/components/Toast';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const { showToast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const redirectTo = `${window.location.origin}/auth/reset-password`;

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      showToast(error.message, 'error');
    } else {
      setIsSuccess(true);
    }
    
    setLoading(false);
  };

  if (isSuccess) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-5">
        <div className="glass max-w-[440px] w-full px-[35px] py-10 text-center">
          <div className="w-[60px] h-[60px] bg-light-moss/20 rounded-full flex items-center justify-center mx-auto mb-5">
            <i className="fa-solid fa-paper-plane text-light-moss text-[1.8rem]"></i>
          </div>
          <h2 className="text-[1.6rem] font-bold mb-[15px]">ส่งอีเมลสำเร็จ!</h2>
          <p className="text-white/80 mb-[30px] leading-[1.6]">
            ระบบได้ส่งลิงก์สำหรับรีเซ็ตรหัสผ่านไปยัง<br/>
            <strong className="text-white text-[1.1rem] block my-2">{email}</strong>
            กรุณาตรวจสอบกล่องจดหมายเข้า (หรือโฟลเดอร์ Junk/Spam) และคลิกลิงก์ยืนยันตัวตนเพื่อตั้งรหัสผ่านใหม่
          </p>
          <Link href="/auth/login" className="btn-primary w-full block text-center">
            กลับไปหน้าเข้าสู่ระบบ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-5">
      <div className="glass max-w-[440px] w-full px-[35px] py-10">
        <h2 className="text-center text-[1.6rem] font-bold mb-[30px]">
          <i className="fa-solid fa-key text-light-moss mr-[10px]"></i>
          ลืมรหัสผ่าน
        </h2>

        <p className="text-[0.9rem] text-center text-white/80 mb-5">
          กรุณากรอกอีเมลของคุณเพื่อรับลิงก์สำหรับเปลี่ยนรหัสผ่านใหม่
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email <span className="required">*</span></label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="example@email.com"
              required
            />
          </div>

          <button type="submit" className="btn-primary w-full mt-[10px]" disabled={loading}>
            {loading ? <div className="spinner w-[18px] h-[18px]"></div> : 'ส่งลิงก์ไปที่อีเมล'}
          </button>
        </form>

        <p className="text-center mt-5 text-[0.9rem] opacity-80">
          นึกรหัสผ่านออกแล้ว?{' '}
          <Link href="/auth/login" className="text-light-moss font-semibold">
            กลับไปเข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </div>
  );
}
