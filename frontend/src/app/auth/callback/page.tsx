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
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="spinner"></div>
      <p className="ml-[15px] text-white">กำลังเข้าสู่ระบบ...</p>
    </div>
  );
}
