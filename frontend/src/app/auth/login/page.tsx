'use client';

import { useState, Suspense, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

function LoginForm() {
  const { signIn, signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || navigator.vendor || (window as any).opera;
    if (ua && (ua.includes('FBAN') || ua.includes('FBAV') || ua.includes('Line') || ua.includes('Instagram'))) {
      setIsInAppBrowser(true);
    }
  }, []);

  // Persist redirect destination across navigations within the login page.
  // If ?next= is present, store it. Otherwise, use the stored value as fallback.
  const nextParam = searchParams.get('next');
  const nextUrl = (() => {
    if (nextParam) {
      sessionStorage.setItem('loginRedirectTo', nextParam);
      return nextParam;
    }
    return sessionStorage.getItem('loginRedirectTo') || '/';
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError('');

    const result = await signIn(email, password);
    if (result.error) {
      const errorMsg = result.error === 'Invalid login credentials' 
        ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' 
        : result.error;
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

    sessionStorage.removeItem('loginRedirectTo');
    showToast('เข้าสู่ระบบสำเร็จ!');
    router.push(nextUrl);
    setLoading(false);
  };

  return (
    <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div className="glass" style={{ maxWidth: '440px', width: '100%', padding: '40px 35px' }}>
        <h2 style={{ textAlign: 'center', fontSize: '1.6rem', fontWeight: 700, marginBottom: '30px' }}>
          <i className="fa-solid fa-beetle" style={{ color: 'var(--light-moss)', marginRight: '10px' }}></i>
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
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                style={{ paddingRight: '45px' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', color: 'var(--white)', opacity: 0.5,
                  cursor: 'pointer', fontSize: '0.9rem'
                }}
              >
                <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '10px' }} disabled={loading}>
            {loading ? <div className="spinner" style={{ width: '18px', height: '18px' }}></div> : 'เข้าสู่ระบบ'}
          </button>

          {authError && (
            <div style={{ marginTop: '15px', padding: '10px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px', color: '#ef4444', fontSize: '0.85rem', textAlign: 'center' }}>
              <i className="fa-solid fa-circle-exclamation" style={{ marginRight: '8px' }}></i>
              {authError}
            </div>
          )}
        </form>

        <div style={{ margin: '20px 0', display: 'flex', alignItems: 'center' }}>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255,255,255,0.1)' }}></div>
          <span style={{ padding: '0 10px', fontSize: '0.85rem', color: 'var(--white)', opacity: 0.6 }}>หรือ</span>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255,255,255,0.1)' }}></div>
        </div>

        {isInAppBrowser && (
          <div style={{ marginBottom: '15px', padding: '12px', background: 'rgba(234, 179, 8, 0.15)', border: '1px solid rgba(234, 179, 8, 0.3)', borderRadius: '8px', color: '#eab308', fontSize: '0.85rem', lineHeight: '1.5' }}>
            <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: '8px' }}></i>
            <strong>แจ้งเตือน:</strong> คุณเปิดเว็บผ่านแอปพลิเคชัน (เช่น Messenger, LINE) 
            ซึ่งอาจถูกบล็อกการล็อกอินด้วย Google
            <br />
            <span style={{ display: 'inline-block', marginTop: '6px' }}>✅ <b>วิธีแก้:</b> กดจุดไข่ปลา หรือ 3 ขีดมุมหน้าจอ เลือก <b>"เปิดในเบราว์เซอร์"</b></span>
          </div>
        )}

        <button 
          type="button" 
          onClick={signInWithGoogle}
          style={{ 
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '10px',
            background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: 'var(--white)', padding: '10px',
            borderRadius: '4px', cursor: 'pointer', transition: 'all 0.3s ease'
          }}
          onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
          onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
        >
          <svg width="18" height="18" viewBox="0 0 48 48" style={{ display: 'block' }}>
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.7 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            <path fill="none" d="M0 0h48v48H0z"/>
          </svg>
          เข้าสู่ระบบด้วย Google
        </button>

        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.9rem', opacity: 0.8 }}>
          ยังไม่มีบัญชี?{' '}
          <Link href="/auth/register" style={{ color: 'var(--light-moss)', fontWeight: 600 }}>
            สมัครสมาชิก
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="loading-center" style={{ minHeight: '80vh' }}><div className="spinner"></div></div>}>
      <LoginForm />
    </Suspense>
  );
}
