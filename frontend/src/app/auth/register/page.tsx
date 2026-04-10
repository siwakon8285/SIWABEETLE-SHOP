'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const { signUp, signIn } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (username.length < 2) {
      showToast('ชื่อผู้ใช้ต้องมีอย่างน้อย 2 ตัวอักษร', 'error');
      return;
    }
    setLoading(true);

    const result = await signUp(email, password, username);
    if (result.error) {
      showToast(result.error, 'error');
    } else {
      showToast('สมัครสมาชิกสำเร็จ! กำลังเข้าสู่ระบบ...', 'success');
      const loginRes = await signIn(email, password);
      if (!loginRes.error) {
        router.push('/');
      } else {
        router.push('/auth/login');
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-5">
      <div className="glass max-w-[440px] w-full px-[35px] py-10">
        <h2 className="text-center text-[1.6rem] font-bold mb-[30px]">
          <i className="fa-solid fa-user-plus text-light-moss mr-[10px]"></i>
          สมัครสมาชิก
        </h2>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username <span className="required">*</span></label>
            <input
              type="text"
              id="username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="ตั้งชื่อผู้ใช้งาน"
              required
            />
          </div>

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

          <div className="form-group">
            <label htmlFor="password">Password <span className="required">*</span></label>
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

          <button type="submit" className="btn-primary w-full mt-[10px]" disabled={loading}>
            {loading ? <div className="spinner w-[18px] h-[18px]"></div> : 'สมัครสมาชิก'}
          </button>
        </form>

        <p className="text-center mt-5 text-[0.9rem] opacity-80">
          มีบัญชีอยู่แล้ว?{' '}
          <Link href="/auth/login" className="text-light-moss font-semibold">
            เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </div>
  );
}
