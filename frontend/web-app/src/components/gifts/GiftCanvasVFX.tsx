import { useEffect, useRef } from 'react';
import { getGiftThemeSpec, type GiftEffectTheme } from './giftEffects';

interface Props {
  active: boolean;
  tier: 'classic' | 'premium' | 'vip';
  theme?: GiftEffectTheme;
  duration: number;
  onDone?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  streak?: boolean;
}

export default function GiftCanvasVFX({ active, tier, theme = 'default', duration, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const spec = getGiftThemeSpec(theme, tier);
    const baseCount = tier === 'vip' ? 80 : tier === 'premium' ? 45 : 26;
    const count = Math.round(baseCount * spec.particleCountMultiplier);
    const particles: Particle[] = [];

    for (let i = 0; i < count; i++) {
      const color = spec.colors[Math.floor(Math.random() * spec.colors.length)];
      if (theme === 'coffee') {
        // Warm rising coffee steam particles
        particles.push({
          x: canvas.width / 2 + (Math.random() - 0.5) * 140,
          y: canvas.height / 2 + 40 + Math.random() * 40,
          vx: (Math.random() - 0.5) * 1.4,
          vy: -(1.5 + Math.random() * 3.2),
          size: 4 + Math.random() * 7,
          color,
          life: 0,
          maxLife: 65 + Math.random() * 45,
          gravity: -0.02,
        });
      } else if (theme === 'car') {
        // Fast horizontal neon speed streaks
        const dir = i % 2 === 0 ? 1 : -1;
        particles.push({
          x: canvas.width / 2 + (Math.random() - 0.5) * 180,
          y: canvas.height / 2 + (Math.random() - 0.5) * 160,
          vx: dir * (7 + Math.random() * 9),
          vy: (Math.random() - 0.5) * 1.5,
          size: 2.5 + Math.random() * 3,
          color,
          life: 0,
          maxLife: 45 + Math.random() * 35,
          gravity: 0,
          streak: true,
        });
      } else if (theme === 'plane') {
        // Diagonal sky contrails & stars
        particles.push({
          x: canvas.width * 0.2 + Math.random() * canvas.width * 0.6,
          y: canvas.height * 0.7 - Math.random() * 140,
          vx: 3.5 + Math.random() * 5,
          vy: -(2.5 + Math.random() * 4),
          size: 2 + Math.random() * 4,
          color,
          life: 0,
          maxLife: 55 + Math.random() * 40,
          gravity: 0.02,
          streak: true,
        });
      } else if (theme === 'dragon') {
        // Fiery upward embers & flame burst
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 2.5 + Math.random() * 7;
        particles.push({
          x: canvas.width / 2,
          y: canvas.height / 2,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.8,
          size: 2.5 + Math.random() * 5,
          color,
          life: 0,
          maxLife: 65 + Math.random() * 45,
          gravity: -0.06,
        });
      } else {
        // Palace / Royal / Classic fireworks burst
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const speed = 2 + Math.random() * 6.5;
        particles.push({
          x: canvas.width / 2,
          y: canvas.height / 2,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          size: 2 + Math.random() * 4.2,
          color,
          life: 0,
          maxLife: 65 + Math.random() * 45,
          gravity: 0.14,
        });
      }
    }

    const start = performance.now();
    const end = start + duration;

    const tick = (now: number) => {
      if (now >= end) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
        onDone?.();
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= theme === 'car' ? 0.992 : 0.98;
        p.life++;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.streak) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active, tier, theme, duration, onDone]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-[80] pointer-events-none"
      style={{ width: '100vw', height: '100vh' }}
    />
  );
}
