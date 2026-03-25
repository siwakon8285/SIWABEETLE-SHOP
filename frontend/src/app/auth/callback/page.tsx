'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    // Supabase client automatically handles the OAuth code exchange
    // and stores the session (handled globally by useAuth hook).
    // We just wait a brief moment and redirect to home.
    const timeout = setTimeout(() => {
      router.push('/');
    }, 1500);

    return () => clearTimeout(timeout);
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
