import { useEffect, useRef, useState } from 'react';
import lottie, { type AnimationItem } from 'lottie-web';
import { Sparkles, RotateCcw, X } from 'lucide-react';
import { resolveMediaUrl } from './utils';

export interface GiftPreviewData {
  nameAr: string;
  category: 'classic' | 'premium' | 'vip';
  price: number;
  iconUrl: string;
  lottieUrl?: string | null;
  durationMs: number;
}

interface ThemeVisual {
  colors: string[];
  ray: string;
  glowInner: string;
  glowOuter: string;
  ringGradient: string;
  ringShadow: string;
}

const THEME_VISUALS: Record<string, ThemeVisual> = {
  dragon: {
    colors: ['#ef4444', '#f97316', '#fbbf24', '#fef08a'],
    ray: 'rgba(239,68,68,0.42)',
    glowInner: 'rgba(249,115,22,0.58)',
    glowOuter: 'rgba(220,38,38,0.28)',
    ringGradient: 'linear-gradient(135deg, #dc2626, #f97316, #fbbf24)',
    ringShadow: '0 0 70px rgba(239,68,68,0.85), inset 0 0 32px rgba(254,240,138,0.35)',
  },
  car: {
    colors: ['#06b6d4', '#3b82f6', '#f43f5e', '#ffffff'],
    ray: 'rgba(6,182,212,0.38)',
    glowInner: 'rgba(59,130,246,0.55)',
    glowOuter: 'rgba(6,182,212,0.25)',
    ringGradient: 'linear-gradient(135deg, #0284c7, #2563eb, #06b6d4)',
    ringShadow: '0 0 65px rgba(6,182,212,0.8), inset 0 0 28px rgba(255,255,255,0.3)',
  },
  palace: {
    colors: ['#fbbf24', '#f59e0b', '#fef08a', '#a855f7'],
    ray: 'rgba(251,191,36,0.45)',
    glowInner: 'rgba(251,191,36,0.6)',
    glowOuter: 'rgba(245,158,11,0.28)',
    ringGradient: 'linear-gradient(135deg, #fbbf24, #d97706, #fef08a)',
    ringShadow: '0 0 75px rgba(251,191,36,0.9), inset 0 0 34px rgba(255,255,255,0.4)',
  },
  plane: {
    colors: ['#38bdf8', '#e0f2fe', '#818cf8', '#ffffff'],
    ray: 'rgba(56,189,248,0.38)',
    glowInner: 'rgba(56,189,248,0.55)',
    glowOuter: 'rgba(129,140,248,0.22)',
    ringGradient: 'linear-gradient(135deg, #0ea5e9, #6366f1, #bae6fd)',
    ringShadow: '0 0 65px rgba(56,189,248,0.8), inset 0 0 28px rgba(255,255,255,0.35)',
  },
  coffee: {
    colors: ['#d97706', '#f59e0b', '#fde68a', '#78350f'],
    ray: 'rgba(217,119,6,0.32)',
    glowInner: 'rgba(217,119,6,0.45)',
    glowOuter: 'rgba(120,53,15,0.22)',
    ringGradient: 'linear-gradient(135deg, #92400e, #d97706, #fbbf24)',
    ringShadow: '0 0 50px rgba(217,119,6,0.7), inset 0 0 22px rgba(253,230,138,0.25)',
  },
  classic: {
    colors: ['#38bdf8', '#818cf8', '#fbbf24'],
    ray: 'rgba(56,189,248,0.28)',
    glowInner: 'rgba(56,189,248,0.45)',
    glowOuter: 'rgba(129,140,248,0.2)',
    ringGradient: 'linear-gradient(135deg, #0284c7, #6366f1)',
    ringShadow: '0 0 45px rgba(56,189,248,0.6), inset 0 0 20px rgba(255,255,255,0.2)',
  },
  premium: {
    colors: ['#d946ef', '#a855f7', '#f472b6', '#fbbf24'],
    ray: 'rgba(217,70,239,0.32)',
    glowInner: 'rgba(217,70,239,0.5)',
    glowOuter: 'rgba(168,85,247,0.22)',
    ringGradient: 'linear-gradient(135deg, #d946ef, #a855f7, #f472b6)',
    ringShadow: '0 0 60px rgba(217,70,239,0.7), inset 0 0 26px rgba(255,255,255,0.25)',
  },
  vip: {
    colors: ['#fbbf24', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#ffffff'],
    ray: 'rgba(251,191,36,0.38)',
    glowInner: 'rgba(251,191,36,0.55)',
    glowOuter: 'rgba(239,68,68,0.24)',
    ringGradient: 'linear-gradient(135deg, #fbbf24, #f59e0b, #ef4444)',
    ringShadow: '0 0 75px rgba(251,191,36,0.85), inset 0 0 34px rgba(255,255,255,0.3)',
  },
};

function detectTheme(name?: string, icon?: string) {
  const t = `${name || ''} ${icon || ''}`.toLowerCase();
  if (t.includes('تنين') || t.includes('dragon') || t.includes('🐉')) return 'dragon';
  if (t.includes('سيار') || t.includes('car') || t.includes('🏎') || t.includes('🚗')) return 'car';
  if (t.includes('قصر') || t.includes('قلع') || t.includes('palace') || t.includes('🏰')) return 'palace';
  if (t.includes('طيار') || t.includes('طائر') || t.includes('plane') || t.includes('✈')) return 'plane';
  if (t.includes('قهو') || t.includes('coffee') || t.includes('☕')) return 'coffee';
  return null;
}

export function LottieThumb({ lottieUrl, iconUrl, size = 40 }: { lottieUrl?: string | null; iconUrl?: string | null; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    if (!lottieUrl || !ref.current) return;
    let anim: AnimationItem | null = null;
    const ctrl = new AbortController();
    (async () => {
      try {
        const res = await fetch(resolveMediaUrl(lottieUrl), { signal: ctrl.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (!ref.current || ctrl.signal.aborted) return;
        anim = lottie.loadAnimation({
          container: ref.current,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: data,
        });
        setReady(true);
      } catch { }
    })();
    return () => {
      ctrl.abort();
      anim?.destroy();
    };
  }, [lottieUrl]);

  if (lottieUrl) {
    return (
      <span className="inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
        <div ref={ref} className={ready ? 'w-full h-full' : 'hidden'} />
        {!ready && <span style={{ fontSize: size * 0.65 }}>{iconUrl || '🎁'}</span>}
      </span>
    );
  }
  return <span style={{ fontSize: size * 0.7 }}>{iconUrl || '🎁'}</span>;
}

export default function GiftPreviewModal({ gift, onClose }: { gift: GiftPreviewData | null; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [runKey, setRunKey] = useState(0);
  const [progress, setProgress] = useState(0);

  const theme = gift ? detectTheme(gift.nameAr, gift.iconUrl) : null;
  const tier = gift?.category || 'classic';
  const visual = THEME_VISUALS[theme || tier] || THEME_VISUALS.classic;
  const isVip = tier === 'vip' || theme === 'dragon' || theme === 'palace';

  useEffect(() => {
    if (!gift) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 560;
    canvas.height = 380;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    const isClassic = tier === 'classic' && !theme;
    const count = isVip ? 85 : tier === 'premium' || theme ? 50 : 24;
    const particles = Array.from({ length: count }, (_, i) => {
      const color = visual.colors[Math.floor(Math.random() * visual.colors.length)];
      if (theme === 'coffee') {
        return {
          x: cx + (Math.random() - 0.5) * 90,
          y: cy + 30 + Math.random() * 25,
          vx: (Math.random() - 0.5) * 1.2,
          vy: -(1.4 + Math.random() * 2.5),
          size: 3.5 + Math.random() * 5,
          color,
          life: 0,
          maxLife: 60 + Math.random() * 40,
          gravity: -0.02,
          streak: false,
        };
      }
      if (theme === 'car') {
        const dir = i % 2 === 0 ? 1 : -1;
        return {
          x: cx + (Math.random() - 0.5) * 120,
          y: cy + (Math.random() - 0.5) * 100,
          vx: dir * (5 + Math.random() * 6),
          vy: (Math.random() - 0.5) * 1.2,
          size: 2.5 + Math.random() * 3,
          color,
          life: 0,
          maxLife: 45 + Math.random() * 30,
          gravity: 0,
          streak: true,
        };
      }
      if (theme === 'plane') {
        return {
          x: 110 + Math.random() * 340,
          y: 260 - Math.random() * 90,
          vx: 3 + Math.random() * 4,
          vy: -(2 + Math.random() * 3.2),
          size: 2 + Math.random() * 3.5,
          color,
          life: 0,
          maxLife: 55 + Math.random() * 35,
          gravity: 0.02,
          streak: true,
        };
      }
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 1.8 + Math.random() * 4.5;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: 2 + Math.random() * 3.8,
        color,
        life: 0,
        maxLife: 55 + Math.random() * 40,
        gravity: theme === 'dragon' ? -0.05 : 0.12,
        streak: false,
      };
    });

    const dur = Math.max(800, gift.durationMs || 2500);
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / dur);
      setProgress(p);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const t = now / 1000;

      if (!isClassic) {
        const baseR = isVip ? 140 : 98;
        const rays = isVip ? 12 : 8;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * (isVip ? 0.65 : 0.42));
        for (let i = 0; i < rays; i++) {
          const a = (Math.PI * 2 * i) / rays;
          const grad = ctx.createLinearGradient(0, 0, Math.cos(a) * baseR * 1.9, Math.sin(a) * baseR * 1.9);
          grad.addColorStop(0, visual.ray);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, baseR * 1.9, a - 0.14, a + 0.14);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        const pulse = 0.5 + 0.5 * Math.sin(t * 3);
        const r = baseR * (0.9 + pulse * 0.25);
        const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        rg.addColorStop(0, visual.glowInner);
        rg.addColorStop(0.6, visual.glowOuter);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += pt.gravity;
        pt.vx *= theme === 'car' ? 0.992 : 0.985;
        pt.life++;
        const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.streak) {
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = pt.size;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x - pt.vx * 2.3, pt.y - pt.vy * 2.3);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      if (p < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [gift, runKey, tier, theme, isVip, visual]);

  if (!gift) return null;

  const ringSize = isVip ? 168 : theme === 'coffee' ? 116 : 138;
  const fadeOut = progress > 0.85 ? (1 - progress) / 0.15 : 1;
  const entranceTransform =
    theme === 'plane'
      ? `translate(${(progress - 0.5) * 70}px, ${(0.5 - progress) * 35}px) scale(${0.75 + progress * 0.3})`
      : theme === 'car'
      ? `translateX(${(0.5 - progress) * 85}px) scale(${0.8 + progress * 0.25})`
      : theme === 'dragon'
      ? `translateY(${Math.sin(progress * 24) * 4}px) scale(${0.75 + progress * 0.35})`
      : `scale(${0.7 + progress * 0.35})`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-400">
            <Sparkles className="w-4 h-4" />
            <span>معاينة تأثير الهدية داخل الغرفة</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1"><X className="w-4 h-4" /></button>
        </div>

        <div className="relative h-[380px] bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center overflow-hidden">
          {isVip && (
            <div
              className="absolute inset-0 bg-black/40 pointer-events-none"
              style={{ opacity: Math.min(1, progress * 4) * (1 - Math.max(0, (progress - 0.7) / 0.3)) }}
            />
          )}
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
          <div
            className="relative z-10 flex flex-col items-center gap-3 text-center"
            style={{ opacity: fadeOut, transform: entranceTransform, transition: 'transform 0.08s' }}
          >
            <div className="relative">
              <div
                className="absolute inset-0 rounded-full blur-2xl"
                style={{
                  background: `radial-gradient(circle, ${visual.glowInner}, transparent 70%)`,
                  transform: `scale(${1.25 + Math.sin(progress * 12) * 0.1})`,
                }}
              />
              <div
                className="relative rounded-full flex items-center justify-center shadow-2xl"
                style={{
                  width: ringSize,
                  height: ringSize,
                  background: visual.ringGradient,
                  boxShadow: visual.ringShadow,
                }}
              >
                <LottieThumb lottieUrl={gift.lottieUrl} iconUrl={gift.iconUrl} size={Math.round(ringSize * 0.66)} />
              </div>
            </div>
            <div className="px-4 py-2 rounded-xl bg-black/70 backdrop-blur-md border border-amber-400/40 shadow-lg">
              <div className="text-sm font-extrabold text-amber-300">
                👑 {gift.nameAr || 'هدية جديدة'} — {gift.price} 🪙
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                المدة: {(gift.durationMs / 1000).toFixed(1)} ثانية
              </div>
            </div>
          </div>
          <div className="absolute bottom-3 left-5 right-5 h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-amber-400 transition-all duration-75" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            الفئة: <b className="text-white">{gift.category === 'vip' ? 'ملكية (مسرح + أشعة ذهبية)' : gift.category === 'premium' ? 'مميزة (مسرح + أشعة بنفسجية)' : 'عادية (شريط كومبو + جزيئات)'}</b>
          </span>
          <button
            type="button"
            onClick={() => setRunKey((k) => k + 1)}
            className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> إعادة التشغيل
          </button>
        </div>
      </div>
    </div>
  );
}
