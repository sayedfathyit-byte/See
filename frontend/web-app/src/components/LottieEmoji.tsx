import { useEffect, useRef, useState } from 'react';
import lottie, { type AnimationItem } from 'lottie-web';
import emojiAnimMap from '../data/emojiAnimMap.json';

const ANIM_MAP = emojiAnimMap as Record<string, string>;

interface LottieEmojiProps {
  hex: string;
  size?: string | number;
  alt?: string;
  fallbackImg?: string;
  className?: string;
}

export function LottieEmoji({ hex, size = '1.35em', alt = '', fallbackImg, className = '' }: LottieEmojiProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const [loaded, setLoaded] = useState(false);
  const animPath = ANIM_MAP[hex];

  useEffect(() => {
    setLoaded(false);
    if (!animPath || !containerRef.current) return;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(animPath, { signal: controller.signal });
        if (!res.ok) return;
        const jsText = await res.text();
        const blob = new Blob([jsText], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        try {
          const mod = await import(/* @vite-ignore */ url);
          const animData = mod.default ?? mod;
          if (!containerRef.current || controller.signal.aborted) return;
          animRef.current = lottie.loadAnimation({
            container: containerRef.current,
            renderer: 'svg',
            loop: true,
            autoplay: true,
            animationData: animData,
            rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
          });
          setLoaded(true);
        } finally {
          URL.revokeObjectURL(url);
        }
      } catch {}
    })();

    return () => {
      controller.abort();
      animRef.current?.destroy();
      animRef.current = null;
    };
  }, [animPath]);

  if (!animPath) {
    if (!fallbackImg) return null;
    return (
      <img
        src={fallbackImg}
        alt={alt}
        draggable={false}
        style={{ width: size, height: size }}
        className={`inline-block align-text-bottom object-contain shrink-0 ${className}`}
      />
    );
  }

  const style: React.CSSProperties = { width: size, height: size };
  return (
    <span
      className={`relative inline-flex items-center justify-center align-text-bottom shrink-0 ${className}`}
      style={style}
      aria-label={alt}
      title={alt}
    >
      {!loaded && fallbackImg && (
        <img src={fallbackImg} alt={alt} draggable={false} style={style} className="object-contain pointer-events-none" />
      )}
      <div ref={containerRef} className={loaded ? 'w-full h-full' : 'hidden'} />
    </span>
  );
}

export function hasLottieAnim(hex: string): boolean {
  return hex in ANIM_MAP;
}
