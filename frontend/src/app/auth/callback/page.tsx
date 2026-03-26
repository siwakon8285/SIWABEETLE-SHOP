'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    // รอให้ Supabase exchange OAuth code เสร็จและ session พร้อมก่อนค่อย redirect
    let isCancelled = false;

    const start = Date.now();
    const maxWaitMs = 10_000;
    const intervalMs = 300;

    const tick = async () => {
      while (!isCancelled && Date.now() - start < maxWaitMs) {
        try {
          const { data } = await supabase.auth.getSession();
          const session = data.session;
          if (session) {
            router.push('/');
            return;
          }
        } catch {
          // ignore - รอ retry
        }

        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), intervalMs);
        });
      }

      // ถ้ายังไม่เจอ session ภายในเวลาที่กำหนด ให้พาไปหน้า login
      if (!isCancelled) router.push('/auth/login');
    };

    void tick();

    return () => {
      isCancelled = true;
    };
  }, [router]);

  return (
    <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <style jsx>{`
        .spinner {
          border: 3px solid rgba(255, 255, 255, 0.1);
          border-left-color: var(--light-moss, #8ab568);
          border-radius: 50%;
          width: 30px;
          height: 30px;
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      <div className="spinner"></div>
      <p style={{ marginLeft: '15px', color: 'var(--white)' }}>กำลังเข้าสู่ระบบ...</p>
    </div>
  );
}
