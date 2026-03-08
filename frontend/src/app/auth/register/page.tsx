'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const { signUp } = useAuth();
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
      showToast('สมัครสมาชิกสำเร็จ! กรุณายืนยันอีเมลของคุณ');
      router.push('/auth/login');
    }
    setLoading(false);
  };

  return (
    <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div className="glass" style={{ maxWidth: '440px', width: '100%', padding: '40px 35px' }}>
        <h2 style={{ textAlign: 'center', fontSize: '1.6rem', fontWeight: 700, marginBottom: '30px' }}>
          <i className="fa-solid fa-user-plus" style={{ color: 'var(--light-moss)', marginRight: '10px' }}></i>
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
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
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
            {loading ? <div className="spinner" style={{ width: '18px', height: '18px' }}></div> : 'สมัครสมาชิก'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.9rem', opacity: 0.8 }}>
          มีบัญชีอยู่แล้ว?{' '}
          <Link href="/auth/login" style={{ color: 'var(--light-moss)', fontWeight: 600 }}>
            เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </div>
  );
}
