'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type CallbackStatus = 'verifying' | 'success' | 'error';

const RETRY_COUNT = 3;
const RETRY_DELAY_MS = 2_000;

function sanitizeNextPath(value: string | null): string {
  if (!value) return '/profile';
  if (!value.startsWith('/') || value.startsWith('//')) return '/profile';
  return value;
}

function wait(ms: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
}

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<CallbackStatus>('verifying');
  const [message, setMessage] = useState('กำลังยืนยันอีเมลของคุณ...');

  useEffect(() => {
    let isCancelled = false;

    async function completeAuthCallback() {
      const code = searchParams.get('code');
      const nextPath = sanitizeNextPath(searchParams.get('next'));

      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }

        for (let attempt = 0; attempt <= RETRY_COUNT; attempt += 1) {
          const { data, error } = await supabase.auth.getSession();
          if (error) throw error;

          if (data.session) {
            if (isCancelled) return;
            setStatus('success');
            setMessage('ยืนยันอีเมลสำเร็จ กำลังพาเข้าสู่ระบบ...');
            router.replace(nextPath);
            return;
          }

          if (attempt < RETRY_COUNT) {
            if (isCancelled) return;
            setMessage('กำลังยืนยันอีเมลของคุณ ระบบอาจใช้เวลาสักครู่...');
            await wait(RETRY_DELAY_MS);
          }
        }

        throw new Error('ไม่พบ session หลังยืนยันอีเมล');
      } catch (error) {
        console.error('Auth callback error:', error);
        if (isCancelled) return;
        setStatus('error');
        setMessage('ลิงก์ยืนยันอีเมลหมดอายุหรือไม่ถูกต้อง กรุณาลองเข้าสู่ระบบอีกครั้ง หรือส่งอีเมลยืนยันใหม่');
      }
    }

    void completeAuthCallback();

    return () => {
      isCancelled = true;
    };
  }, [router, searchParams]);

  const iconClass = status === 'success'
    ? 'fa-circle-check text-light-moss'
    : status === 'error'
      ? 'fa-circle-exclamation text-red-400'
      : 'fa-circle-notch fa-spin text-light-moss';

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-5">
      <div className="glass max-w-[440px] w-full px-[35px] py-10 text-center">
        <div className="mb-5 text-[2.4rem]">
          <i className={`fa-solid ${iconClass}`}></i>
        </div>
        <h1 className="mb-3 text-[1.5rem] font-bold">
          {status === 'error' ? 'ยืนยันอีเมลไม่สำเร็จ' : 'กำลังยืนยันบัญชี'}
        </h1>
        <p className="text-white/80 leading-[1.7]">{message}</p>

        {status === 'error' ? (
          <div className="mt-6 flex flex-col gap-3">
            <Link href="/auth/login" className="btn-primary w-full">
              กลับไปหน้าเข้าสู่ระบบ
            </Link>
            <Link href="/auth/register" className="rounded-xl border border-white/20 px-4 py-3 text-[0.9rem] font-semibold text-white transition hover:bg-white/10">
              สมัครสมาชิกอีกครั้ง
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="loading-center min-h-[80vh]"><div className="spinner"></div></div>}>
      <CallbackContent />
    </Suspense>
  );
}
