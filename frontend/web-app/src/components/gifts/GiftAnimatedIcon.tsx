import { useEffect, useRef, useState } from 'react';
import lottie, { type AnimationItem } from 'lottie-web';
import { LottieEmoji, hasLottieAnim } from '../LottieEmoji';
import emojiAssetMap from '../../data/emojiAssetMap.json';
import { resolveMediaUrl } from '../room/roomConstants';

const ASSET_MAP = emojiAssetMap as Record<string, string>;

const FALLBACK_LOTTIE_HEX: Record<string, string> = {
  '1f496': '1f495', // 💖 -> 💕
  '1f451': '1f3c6', // 👑 -> 🏆
  '2764': '1f493',  // ❤️ -> 💓
  '1f525': '1f386', // 🔥 -> 🎆
};

export function emojiToHex(emoji?: string | null): string {
  if (!emoji) return '1f381';
  const codes = Array.from(emoji)
    .map((c) => c.codePointAt(0)?.toString(16).toLowerCase())
    .filter((h): h is string => Boolean(h && h !== 'fe0f' && h !== '200d'));
  if (codes.length === 0) return '1f381';
  const joined = codes.join('-');
  if (hasLottieAnim(joined)) return joined;
  if (hasLottieAnim(codes[0])) return codes[0];
  if (FALLBACK_LOTTIE_HEX[codes[0]]) return FALLBACK_LOTTIE_HEX[codes[0]];
  return codes[0];
}

export function GiftAnimatedIcon({
  icon,
  lottieUrl,
  size = 44,
  alt = 'هدية',
  className = '',
}: {
  icon?: string | null;
  lottieUrl?: string | null;
  size?: number | string;
  alt?: string;
  className?: string;
}) {
  const customRef = useRef<HTMLDivElement>(null);
  const [customReady, setCustomReady] = useState(false);

  useEffect(() => {
    setCustomReady(false);
    if (!lottieUrl || !customRef.current) return;
    let anim: AnimationItem | null = null;
    const ctrl = new AbortController();
    const resolvedUrl = resolveMediaUrl(lottieUrl) || lottieUrl;
    (async () => {
      try {
        const res = await fetch(resolvedUrl, { signal: ctrl.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (!customRef.current || ctrl.signal.aborted) return;
        anim = lottie.loadAnimation({
          container: customRef.current,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: data,
          rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
        });
        setCustomReady(true);
      } catch {}
    })();
    return () => {
      ctrl.abort();
      anim?.destroy();
    };
  }, [lottieUrl]);

  if (lottieUrl) {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`} style={{ width: size, height: size }}>
        <div ref={customRef} className={customReady ? 'w-full h-full' : 'hidden'} />
        {!customReady && <span style={{ fontSize: typeof size === 'number' ? size * 0.72 : '1.8rem' }}>{icon || '🎁'}</span>}
      </span>
    );
  }

  const hex = emojiToHex(icon);
  if (hasLottieAnim(hex)) {
    return (
      <LottieEmoji
        hex={hex}
        size={size}
        alt={alt}
        fallbackImg={ASSET_MAP[hex]}
        className={className}
      />
    );
  }

  if (ASSET_MAP[hex]) {
    return <img src={ASSET_MAP[hex]} alt={alt} draggable={false} style={{ width: size, height: size }} className={`object-contain shrink-0 ${className}`} />;
  }

  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${className}`} style={{ width: size, height: size, fontSize: typeof size === 'number' ? size * 0.72 : '1.8rem' }}>
      {icon || '🎁'}
    </span>
  );
}
