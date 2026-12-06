export type GiftEffectTheme = 'dragon' | 'car' | 'palace' | 'plane' | 'coffee' | 'heart' | 'default';

export interface GiftThemeSpec {
  theme: GiftEffectTheme;
  label: string;
  colors: string[];
  rayColor: string;
  glowInner: string;
  glowOuter: string;
  ringGradient: string;
  ringShadow: string;
  particleCountMultiplier: number;
}

export function detectGiftEffectTheme(name?: string | null, icon?: string | null): GiftEffectTheme {
  const text = `${name || ''} ${icon || ''}`.toLowerCase();
  if (text.includes('تنين') || text.includes('dragon') || text.includes('🐉') || text.includes('🐲')) return 'dragon';
  if (text.includes('سيار') || text.includes('car') || text.includes('🏎') || text.includes('🚗')) return 'car';
  if (text.includes('قصر') || text.includes('قلع') || text.includes('palace') || text.includes('castle') || text.includes('🏰')) return 'palace';
  if (text.includes('طيار') || text.includes('طائر') || text.includes('plane') || text.includes('jet') || text.includes('✈') || text.includes('🛩')) return 'plane';
  if (text.includes('قهو') || text.includes('coffee') || text.includes('☕')) return 'coffee';
  if (text.includes('قلب') || text.includes('heart') || /❤️|💖|💕|💘|💗/.test(text)) return 'heart';
  return 'default';
}

export function getGiftThemeSpec(theme: GiftEffectTheme, tier: string): GiftThemeSpec {
  switch (theme) {
    case 'dragon':
      return {
        theme,
        label: 'تأثير التنين الناري 🔥',
        colors: ['#ef4444', '#f97316', '#fbbf24', '#dc2626', '#fef08a'],
        rayColor: 'rgba(239,68,68,0.42)',
        glowInner: 'rgba(249,115,22,0.58)',
        glowOuter: 'rgba(220,38,38,0.28)',
        ringGradient: 'linear-gradient(135deg, #dc2626, #f97316, #fbbf24)',
        ringShadow: '0 0 85px rgba(239,68,68,0.85), inset 0 0 40px rgba(254,240,138,0.35)',
        particleCountMultiplier: 1.4,
      };
    case 'car':
      return {
        theme,
        label: 'تأثير السيارة الرياضية ⚡',
        colors: ['#06b6d4', '#3b82f6', '#f43f5e', '#fbbf24', '#ffffff'],
        rayColor: 'rgba(6,182,212,0.38)',
        glowInner: 'rgba(59,130,246,0.55)',
        glowOuter: 'rgba(6,182,212,0.25)',
        ringGradient: 'linear-gradient(135deg, #0284c7, #2563eb, #06b6d4)',
        ringShadow: '0 0 75px rgba(6,182,212,0.8), inset 0 0 32px rgba(255,255,255,0.3)',
        particleCountMultiplier: 1.25,
      };
    case 'palace':
      return {
        theme,
        label: 'تأثير القصر الملكي 👑',
        colors: ['#fbbf24', '#f59e0b', '#fef08a', '#ffffff', '#a855f7'],
        rayColor: 'rgba(251,191,36,0.45)',
        glowInner: 'rgba(251,191,36,0.6)',
        glowOuter: 'rgba(245,158,11,0.28)',
        ringGradient: 'linear-gradient(135deg, #fbbf24, #d97706, #fef08a)',
        ringShadow: '0 0 90px rgba(251,191,36,0.9), inset 0 0 42px rgba(255,255,255,0.4)',
        particleCountMultiplier: 1.5,
      };
    case 'plane':
      return {
        theme,
        label: 'تأثير الطيارة الخاصة ✈️',
        colors: ['#38bdf8', '#e0f2fe', '#818cf8', '#ffffff', '#fbbf24'],
        rayColor: 'rgba(56,189,248,0.38)',
        glowInner: 'rgba(56,189,248,0.55)',
        glowOuter: 'rgba(129,140,248,0.22)',
        ringGradient: 'linear-gradient(135deg, #0ea5e9, #6366f1, #bae6fd)',
        ringShadow: '0 0 75px rgba(56,189,248,0.8), inset 0 0 32px rgba(255,255,255,0.35)',
        particleCountMultiplier: 1.2,
      };
    case 'coffee':
      return {
        theme,
        label: 'تأثير القهوة الدافئة ☕',
        colors: ['#d97706', '#f59e0b', '#fde68a', '#78350f', '#ffffff'],
        rayColor: 'rgba(217,119,6,0.3)',
        glowInner: 'rgba(217,119,6,0.45)',
        glowOuter: 'rgba(120,53,15,0.22)',
        ringGradient: 'linear-gradient(135deg, #92400e, #d97706, #fbbf24)',
        ringShadow: '0 0 55px rgba(217,119,6,0.7), inset 0 0 25px rgba(253,230,138,0.25)',
        particleCountMultiplier: 1.0,
      };
    case 'heart':
      return {
        theme,
        label: 'تأثير القلب النابض 💖',
        colors: ['#fb7185', '#f43f5e', '#ec4899', '#fda4af', '#ffffff'],
        rayColor: 'rgba(244,63,94,0.34)',
        glowInner: 'rgba(251,113,133,0.58)',
        glowOuter: 'rgba(236,72,153,0.25)',
        ringGradient: 'linear-gradient(135deg, #fb7185, #e11d48, #f9a8d4)',
        ringShadow: '0 0 70px rgba(244,63,94,0.78), inset 0 0 32px rgba(255,255,255,0.34)',
        particleCountMultiplier: 1.0,
      };
    default: {
      const isVip = tier === 'vip';
      return {
        theme: 'default',
        label: isVip ? 'تأثير ملكي 👑' : tier === 'premium' ? 'تأثير مميز ✨' : 'تأثير كلاسيكي',
        colors: isVip
          ? ['#fbbf24', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#ffffff']
          : tier === 'premium'
          ? ['#d946ef', '#a855f7', '#f472b6', '#fbbf24']
          : ['#38bdf8', '#818cf8', '#fbbf24'],
        rayColor: isVip ? 'rgba(251,191,36,0.35)' : 'rgba(217,70,239,0.3)',
        glowInner: isVip ? 'rgba(251,191,36,0.5)' : 'rgba(217,70,239,0.45)',
        glowOuter: isVip ? 'rgba(239,68,68,0.2)' : 'rgba(168,85,247,0.2)',
        ringGradient: isVip
          ? 'linear-gradient(135deg, #fbbf24, #f59e0b, #ef4444)'
          : 'linear-gradient(135deg, #d946ef, #a855f7, #f472b6)',
        ringShadow: isVip
          ? '0 0 80px rgba(251,191,36,0.8), inset 0 0 40px rgba(255,255,255,0.3)'
          : '0 0 60px rgba(217,70,239,0.7), inset 0 0 30px rgba(255,255,255,0.25)',
        particleCountMultiplier: 1.0,
      };
    }
  }
}
