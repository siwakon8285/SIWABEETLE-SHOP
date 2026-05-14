'use client';

import { useState, Suspense, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

function sanitizeNextPath(value: string | null): string {
  if (!value) return '/';
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

function isEmailNotConfirmedError(error: string): boolean {
  return error.toLowerCase().includes('email not confirmed');
}

function getFriendlyAuthError(error: string): string {
  const normalizedError = error.toLowerCase();

  if (error === 'Invalid login credentials') {
    return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  }

  if (isEmailNotConfirmedError(error)) {
    return 'อีเมลนี้ยังไม่ได้ยืนยัน หากคุณเพิ่งกดลิงก์ยืนยัน กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
  }

  if (normalizedError.includes('rate limit') || normalizedError.includes('security purposes')) {
    return 'ส่งคำขอถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
  }

  return error;
}

function LoginForm() {
  const { signIn, signInWithGoogle, resendConfirmationEmail } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [authError, setAuthError] = useState('');
  const [emailConfirmationPending, setEmailConfirmationPending] = useState(false);
  const [isInAppBrowser] = useState(() => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || navigator.vendor || (window as Window & typeof globalThis & { opera?: string }).opera;
    return Boolean(ua && (ua.includes('FBAN') || ua.includes('FBAV') || ua.includes('Line') || ua.includes('Instagram')));
  });
  const nextUrl = useMemo(() => {
    const nextParam = searchParams.get('next');
    if (nextParam) return sanitizeNextPath(nextParam);
    if (typeof window === 'undefined') return '/';
    try {
      return sanitizeNextPath(sessionStorage.getItem('loginRedirectTo'));
    } catch {
      return '/';
    }
  }, [searchParams]);

  useEffect(() => {
    const nextParam = searchParams.get('next');
    if (!nextParam) return;
    try {
      sessionStorage.setItem('loginRedirectTo', sanitizeNextPath(nextParam));
    } catch {
      // Ignore storage errors
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    setEmailConfirmationPending(false);

    const result = await signIn(email, password);
    if (result.error) {
      const errorMsg = getFriendlyAuthError(result.error);
      setEmailConfirmationPending(isEmailNotConfirmedError(result.error));
      setAuthError(errorMsg);
      showToast(errorMsg, 'error');
      setLoading(false);
      return;
    }

    // Wait for the Supabase session to be fully established before navigating.
    // This prevents the payment page guard from seeing user=null and bouncing back.
    let retries = 0;
    while (retries < 10) {
      const { data } = await supabase.auth.getSession();
      if (data.session) break;
      await new Promise(r => setTimeout(r, 200));
      retries++;
    }

    try {
      sessionStorage.removeItem('loginRedirectTo');
    } catch {
      // Ignore storage errors
    }
    
    showToast('เข้าสู่ระบบสำเร็จ!');
    router.push(nextUrl);
    setLoading(false);
  };

  const handleResendConfirmation = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      showToast('กรุณากรอกอีเมลก่อนส่งลิงก์ยืนยันอีกครั้ง', 'error');
      return;
    }

    setResendingConfirmation(true);
    const result = await resendConfirmationEmail(trimmedEmail);
    if (result.error) {
      const errorMsg = getFriendlyAuthError(result.error);
      setAuthError(errorMsg);
      showToast(errorMsg, 'error');
      setResendingConfirmation(false);
      return;
    }

    showToast('ส่งอีเมลยืนยันอีกครั้งแล้ว กรุณาตรวจกล่องจดหมาย', 'success');
    setResendingConfirmation(false);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-5">
      <div className="glass max-w-[440px] w-full px-[35px] py-10">
        <h2 className="text-center text-[1.6rem] font-bold mb-[30px]">
          <i className="fa-solid fa-beetle text-light-moss mr-[10px]"></i>
          เข้าสู่ระบบ
        </h2>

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
            <div className="text-right mt-[8px]">
              <Link href="/auth/forgot-password" className="text-[#a4c98f] text-[0.85rem] hover:text-white transition-colors duration-300">
                ลืมรหัสผ่าน?
              </Link>
            </div>
          </div>

          <button type="submit" className="btn-primary w-full mt-[10px]" disabled={loading}>
            {loading ? <div className="spinner w-[18px] h-[18px]"></div> : 'เข้าสู่ระบบ'}
          </button>

          {authError && (
            <div className="mt-[15px] p-[10px] bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-[0.85rem] text-center">
              <div>
                <i className="fa-solid fa-circle-exclamation mr-2"></i>
                {authError}
              </div>
              {emailConfirmationPending && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resendingConfirmation}
                  className="mt-3 inline-flex items-center justify-center gap-2 rounded-lg border border-red-400/40 px-3 py-2 text-[0.8rem] font-semibold text-red-100 transition hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resendingConfirmation ? (
                    <span className="spinner h-[14px] w-[14px]"></span>
                  ) : (
                    <i className="fa-solid fa-envelope"></i>
                  )}
                  ส่งอีเมลยืนยันอีกครั้ง
                </button>
              )}
            </div>
          )}
        </form>

        <div className="my-5 flex items-center">
          <div className="flex-1 h-px bg-white/10"></div>
          <span className="px-[10px] text-[0.85rem] text-white opacity-60">หรือ</span>
          <div className="flex-1 h-px bg-white/10"></div>
        </div>

        {isInAppBrowser && (
          <div className="mb-[15px] p-3 bg-yellow-500/15 border border-yellow-500/30 rounded-lg text-yellow-500 text-[0.85rem] leading-[1.5]">
            <i className="fa-solid fa-triangle-exclamation mr-2"></i>
            <strong>แจ้งเตือน:</strong> คุณเปิดเว็บผ่านแอปพลิเคชัน (เช่น Messenger, LINE) 
            ซึ่งอาจถูกบล็อกการล็อกอินด้วย Google
            <br />
            <span className="inline-block mt-[6px]">✅ <b>วิธีแก้:</b> กดจุดไข่ปลา หรือ 3 ขีดมุมหน้าจอ เลือก <b>&quot;เปิดในเบราว์เซอร์&quot;</b></span>
          </div>
        )}

        <button 
          type="button" 
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-[10px] mb-[10px] bg-transparent border border-white/20 text-white p-[10px] rounded cursor-pointer transition-all duration-300 hover:bg-white/5"
        >
          <svg width="18" height="18" viewBox="0 0 48 48" className="block">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.7 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            <path fill="none" d="M0 0h48v48H0z"/>
          </svg>
          เข้าสู่ระบบด้วย Google
        </button>

        <p className="text-center mt-5 text-[0.9rem] opacity-80">
          ยังไม่มีบัญชี?{' '}
          <Link href="/auth/register" className="text-light-moss font-semibold">
            สมัครสมาชิก
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="loading-center min-h-[80vh]"><div className="spinner"></div></div>}>
      <LoginForm />
    </Suspense>
  );
}
