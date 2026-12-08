import { memo, useEffect, useState } from 'react';

interface MicCountdownProps {
  expiresAt: string;
  padded?: boolean;
  className?: string;
  warningBelowSeconds?: number;
}

export const MicCountdown = memo(function MicCountdown({
  expiresAt,
  padded = false,
  className = '',
  warningBelowSeconds,
}: MicCountdownProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [expiresAt]);

  const remaining = Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000));
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const display = padded
    ? `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
  const warning = warningBelowSeconds !== undefined && remaining <= warningBelowSeconds;

  return <span className={`${className}${warning ? ' text-rose-600' : ''}`}>{display}</span>;
});
