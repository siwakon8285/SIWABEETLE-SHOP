'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

// ==========================================
// Firefly Canvas — หิ่งห้อยในป่ามืด
// ==========================================
function FireflyCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener('resize', resize);

    interface Firefly { x: number; y: number; r: number; vx: number; vy: number; alpha: number; phase: number; speed: number; }
    const flies: Firefly[] = Array.from({ length: 35 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 2.5 + 1,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.3,
      alpha: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.02 + 0.008,
    }));

    const draw = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const f of flies) {
        f.x += f.vx; f.y += f.vy;
        f.alpha = 0.3 + Math.sin(t * f.speed + f.phase) * 0.5;
        if (f.x < -10) f.x = canvas.width + 10;
        if (f.x > canvas.width + 10) f.x = -10;
        if (f.y < -10) f.y = canvas.height + 10;
        if (f.y > canvas.height + 10) f.y = -10;
        // glow
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 8);
        grad.addColorStop(0, `rgba(180, 220, 80, ${f.alpha * 0.35})`);
        grad.addColorStop(1, 'rgba(180, 220, 80, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 8, 0, Math.PI * 2); ctx.fill();
        // core
        ctx.fillStyle = `rgba(200, 240, 100, ${f.alpha})`;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      animId = requestAnimationFrame(draw);
    };
    animId = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize); };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 z-0 pointer-events-none" />;
}

// ==========================================
// 404 Page
// ==========================================
export default function NotFound() {
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center px-5 text-center bg-[#060f08] overflow-hidden select-none">

      {/* === Ambient Glow Orbs === */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[15%] left-[20%] w-[450px] h-[450px] rounded-full bg-[rgba(139,195,74,0.06)] blur-[140px] animate-pulse" />
        <div className="absolute bottom-[20%] right-[15%] w-[350px] h-[350px] rounded-full bg-[rgba(212,160,23,0.04)] blur-[120px] animate-pulse" />
        <div className="absolute top-[60%] left-[55%] w-[200px] h-[200px] rounded-full bg-[rgba(34,197,94,0.05)] blur-[100px]" />
      </div>

      {/* === Firefly Particles === */}
      <FireflyCanvas />

      {/* === Floating Leaves (CSS only) === */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-[1]">
        {['🍃', '🌿', '☘️', '🍂', '🍃'].map((leaf, i) => (
          <span
            key={i}
            className="absolute text-[1.5rem] opacity-20"
            style={{
              left: `${15 + i * 18}%`,
              animationName: 'leafDrift',
              animationDuration: `${12 + i * 4}s`,
              animationDelay: `${i * 2.5}s`,
              animationTimingFunction: 'linear',
              animationIterationCount: 'infinite',
            }}
          >{leaf}</span>
        ))}
      </div>

      {/* === Main Content (No Card — Direct on BG) === */}
      <div className="relative z-10 flex flex-col items-center gap-3">

        {/* Beetle — floating + rotating */}
        <div className="relative mb-4">
          <span className="text-[5.5rem] leading-none inline-block"
            style={{
              animationName: 'beetleFly',
              animationDuration: '4s',
              animationTimingFunction: 'ease-in-out',
              animationIterationCount: 'infinite',
            }}
          >🪲</span>
          {/* Shadow */}
          <div className="mx-auto w-[60px] h-[10px] rounded-full bg-[rgba(139,195,74,0.2)] blur-[5px] mt-2"
            style={{
              animationName: 'shadowPulse',
              animationDuration: '4s',
              animationTimingFunction: 'ease-in-out',
              animationIterationCount: 'infinite',
            }}
          />
        </div>

        {/* 404 — HUGE Animated gradient */}
        <h1
          className="font-['Outfit',sans-serif] text-[clamp(8rem,25vw,14rem)] font-black leading-[0.85] tracking-[-6px] bg-clip-text text-transparent drop-shadow-[0_0_60px_rgba(139,195,74,0.15)]"
          style={{
            backgroundImage: 'linear-gradient(135deg, #8bc34a 0%, #d4a017 35%, #22c55e 65%, #f5c518 100%)',
            backgroundSize: '300% 300%',
            animationName: 'gradientShift',
            animationDuration: '5s',
            animationTimingFunction: 'ease-in-out',
            animationIterationCount: 'infinite',
            animationDirection: 'alternate',
          }}
        >
          404
        </h1>

        {/* Divider line — glowing */}
        <div className="w-[80px] h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#8bc34a] to-transparent my-3" />

        {/* Message */}
        <h2 className="text-[clamp(1.2rem,3vw,1.6rem)] font-bold text-white/85">
          ไม่พบหน้าที่คุณกำลังมองหา
        </h2>
        <p className="text-[clamp(0.85rem,2vw,1rem)] text-white/40 max-w-[380px] leading-relaxed">
          หน้าเพจนี้อาจถูกย้าย ลบออก หรือ URL ไม่ถูกต้อง
        </p>

        {/* Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 mt-8">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-br from-[#1a3a1f] to-[#2e7d32] border border-[rgba(139,195,74,0.35)] text-white font-semibold text-[0.95rem] tracking-wide transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_0_30px_rgba(139,195,74,0.25)] hover:border-[#8bc34a] active:translate-y-0"
          >
            <i className="fa-solid fa-house text-[0.85rem]" />
            กลับหน้าแรก
          </Link>
          <button
            onClick={() => typeof window !== 'undefined' && window.history.back()}
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-white/[0.05] border border-white/10 text-white/70 font-medium text-[0.95rem] transition-all duration-300 hover:bg-white/[0.08] hover:text-white hover:border-white/20 hover:-translate-y-1 active:translate-y-0"
          >
            <i className="fa-solid fa-arrow-left text-[0.85rem]" />
            ย้อนกลับ
          </button>
        </div>
      </div>

      {/* === Keyframe Animations (scoped style tag) === */}
      <style>{`
        @keyframes beetleFly {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          25% { transform: translateY(-14px) rotate(-5deg); }
          50% { transform: translateY(-6px) rotate(3deg); }
          75% { transform: translateY(-18px) rotate(-3deg); }
        }
        @keyframes shadowPulse {
          0%, 100% { transform: scaleX(1); opacity: 0.4; }
          25% { transform: scaleX(0.7); opacity: 0.2; }
          50% { transform: scaleX(0.9); opacity: 0.35; }
          75% { transform: scaleX(0.6); opacity: 0.15; }
        }
        @keyframes gradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes leafDrift {
          0% { top: -5%; transform: translateX(0) rotate(0deg); opacity: 0; }
          10% { opacity: 0.2; }
          90% { opacity: 0.2; }
          100% { top: 105%; transform: translateX(80px) rotate(360deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
