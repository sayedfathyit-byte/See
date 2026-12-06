import { useEffect, useRef, useState } from 'react'
import GiftCanvasVFX from './GiftCanvasVFX'
import { GiftAnimatedIcon } from './GiftAnimatedIcon'
import { detectGiftEffectTheme, getGiftThemeSpec } from './giftEffects'

interface GiftReceivedPayload {
  gift: { id: string; name: string; tier: string; icon: string; lottieUrl?: string | null; durationMs?: number | null }
  sender: { id: string; username: string }
  receiver: { id: string; username: string }
  quantity: number
  note?: string | null
}

interface QueueItem extends GiftReceivedPayload {
  startedAt: number
}

const DURATION: Record<string, number> = {
  classic: 1500,
  premium: 3500,
  vip: 5000,
}

function getEffectDuration(item: QueueItem) {
  const tier = item.gift.tier?.toLowerCase() || 'premium'
  const theme = detectGiftEffectTheme(item.gift.name, item.gift.icon)
  const requested = Number(item.gift.durationMs) || DURATION[tier] || 3500
  const minimum = theme === 'car' ? 3200 : theme === 'heart' ? 2200 : 1200
  return Math.min(7500, Math.max(minimum, requested))
}

export default function GiftStageOverlay({ gift }: { gift: GiftReceivedPayload | null }) {
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [current, setCurrent] = useState<QueueItem | null>(null)
  const [progress, setProgress] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!gift) return
    const tier = gift.gift.tier?.toLowerCase() || 'classic'
    const theme = detectGiftEffectTheme(gift.gift.name, gift.gift.icon)
    if (tier !== 'premium' && tier !== 'vip' && theme === 'default') return
    setQueue((q) => [...q, { ...gift, startedAt: Date.now() }].slice(-4))
  }, [gift])

  useEffect(() => {
    if (current || queue.length === 0) return
    const next = queue[0]
    setQueue((q) => q.slice(1))
    setCurrent(next)
  }, [current, queue])

  useEffect(() => {
    if (!current) {
      setProgress(0)
      return
    }
    const dur = getEffectDuration(current)
    setProgress(0)
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur)
      setProgress(p)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const timer = window.setTimeout(() => {
      setCurrent(null)
    }, dur)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }, [current])

  useEffect(() => {
    if (!current) return
    const resize = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    window.addEventListener('resize', resize)
    resize()
    return () => window.removeEventListener('resize', resize)
  }, [current])

  // animated glow canvas behind gift
  useEffect(() => {
    if (!current) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight
    const cx = canvas.width / 2
    const cy = canvas.height / 2
    let raf: number
    const draw = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const t = now / 1000
      const tier = current.gift.tier?.toLowerCase() || 'premium'
      const theme = detectGiftEffectTheme(current.gift.name, current.gift.icon)
      const spec = getGiftThemeSpec(theme, tier)
      const isVip = tier === 'vip' || theme === 'dragon' || theme === 'palace'
      const baseR = isVip ? 185 : 125
      // rotating light rays
      const rays = isVip ? 12 : 8
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(t * (isVip ? 0.65 : 0.4))
      for (let i = 0; i < rays; i++) {
        const a = (Math.PI * 2 * i) / rays
        const grad = ctx.createLinearGradient(0, 0, Math.cos(a) * baseR * 2, Math.sin(a) * baseR * 2)
        grad.addColorStop(0, spec.rayColor)
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.arc(0, 0, baseR * 2, a - 0.12, a + 0.12)
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
      // pulsing radial glow
      const pulse = 0.5 + 0.5 * Math.sin(t * 3)
      const r = baseR * (0.9 + pulse * 0.25)
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      rg.addColorStop(0, spec.glowInner)
      rg.addColorStop(0.6, spec.glowOuter)
      rg.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [current])

  if (!current) return null
  const tier = current.gift.tier?.toLowerCase() || 'premium'
  const theme = detectGiftEffectTheme(current.gift.name, current.gift.icon)
  const spec = getGiftThemeSpec(theme, tier)
  const isVip = tier === 'vip' || theme === 'dragon' || theme === 'palace'
  const size = isVip ? 260 : theme === 'coffee' ? 140 : 185
  const fadeOut = progress > 0.85 ? (1 - progress) / 0.15 : 1
  const dur = getEffectDuration(current)
  const entranceTransform =
    theme === 'plane'
      ? `translate(${(progress - 0.5) * 90}px, ${(0.5 - progress) * 45}px) scale(${0.75 + progress * 0.35})`
      : theme === 'car'
      ? `translateX(${(0.5 - progress) * 110}px) scale(${0.8 + progress * 0.3})`
      : theme === 'dragon'
      ? `translateY(${Math.sin(progress * 26) * 5}px) scale(${0.7 + progress * 0.42})`
      : `scale(${0.6 + progress * 0.45})`

  return (
    <>
      <GiftCanvasVFX
        active={Boolean(current)}
        tier={tier as any}
        theme={theme}
        duration={dur}
      />
      <canvas ref={canvasRef} className="fixed inset-0 z-[78] pointer-events-none" style={{ width: '100vw', height: '100vh' }} />
      <div className="fixed inset-0 z-[79] pointer-events-none flex items-center justify-center" style={{ opacity: fadeOut }}>
        {theme === 'car' && <div aria-hidden="true" className="gift-car-drive absolute left-0 top-[64vh] text-6xl sm:text-8xl">🏎️💨</div>}
        {isVip && <div className="absolute inset-0 bg-black/40 transition-opacity" style={{ opacity: Math.min(1, progress * 4) * (1 - Math.max(0, (progress - 0.7) / 0.3)) }} />}
        <div className="relative flex flex-col items-center gap-3" style={{ transform: entranceTransform, transition: 'transform 0.1s' }}>
          {/* floating gift with glow ring */}
          <div className="relative">
            <div
              className="absolute inset-0 rounded-full blur-2xl"
              style={{
                background: `radial-gradient(circle, ${spec.glowInner}, transparent 70%)`,
                transform: `scale(${1.3 + Math.sin(progress * 12) * 0.1})`,
              }}
            />
            <div
              className={`relative rounded-full flex items-center justify-center font-bold shadow-2xl ${theme === 'heart' ? 'gift-heartbeat' : ''}`}
              style={{
                width: size,
                height: size,
                background: spec.ringGradient,
                boxShadow: spec.ringShadow,
              }}
            >
              <GiftAnimatedIcon
                icon={current.gift.icon}
                lottieUrl={current.gift.lottieUrl}
                size={Math.round(size * 0.68)}
                alt={current.gift.name}
              />
            </div>
          </div>
          {isVip && (
            <div className="px-5 py-2.5 rounded-xl bg-black/70 backdrop-blur-md text-amber-300 font-bold text-base border border-amber-400/50 shadow-lg">
              👑 {current.sender.username} أهدى {current.receiver.username} {current.gift.name}!
            </div>
          )}
          {!isVip && (
            <div className="px-4 py-1.5 rounded-lg bg-black/60 backdrop-blur-md text-fuchsia-200 font-semibold text-sm border border-fuchsia-400/40">
              {current.sender.username} → {current.receiver.username}: {current.gift.name} x{current.quantity}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
