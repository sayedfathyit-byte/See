import { useEffect, useState } from 'react'
import { GiftAnimatedIcon } from './GiftAnimatedIcon'

interface GiftReceivedPayload {
  gift: { id: string; name: string; tier: string; icon: string; lottieUrl?: string | null }
  sender: { id: string; username: string }
  receiver: { id: string; username: string }
  quantity: number
}

interface ComboCard {
  key: string
  gift: GiftReceivedPayload['gift']
  sender: GiftReceivedPayload['sender']
  receiver: GiftReceivedPayload['receiver']
  count: number
  expiresAt: number
}

const TIER_GRADIENT: Record<string, string> = {
  classic: 'from-sky-500/80 to-indigo-600/80',
  premium: 'from-fuchsia-600/85 to-purple-700/85',
  vip: 'from-amber-500/90 via-yellow-500/85 to-rose-600/90',
}

export default function GiftComboStack({ gift }: { gift: GiftReceivedPayload | null }) {
  const [cards, setCards] = useState<ComboCard[]>([])

  useEffect(() => {
    if (!gift) return
    const tier = gift.gift.tier?.toLowerCase() || 'classic'
    if (tier === 'vip') return // VIP handled by stage overlay
    const key = `${gift.sender.id}-${gift.gift.id}-${gift.receiver.id}`
    setCards((prev) => {
      const existing = prev.find((c) => c.key === key && c.expiresAt > Date.now())
      if (existing) {
        return prev.map((c) =>
          c.key === key && c.expiresAt > Date.now()
            ? { ...c, count: c.count + gift.quantity, expiresAt: Date.now() + 4000 }
            : c
        )
      }
      return [...prev, { key, gift: gift.gift, sender: gift.sender, receiver: gift.receiver, count: gift.quantity, expiresAt: Date.now() + 4000 }]
    })
  }, [gift])

  // cleanup expired
  useEffect(() => {
    const interval = setInterval(() => {
      setCards((prev) => prev.filter((c) => c.expiresAt > Date.now()))
    }, 500)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="fixed right-2 top-20 z-40 flex flex-col gap-2 pointer-events-none max-w-[260px]">
      {cards.slice(-3).map((c) => (
        <div
          key={c.key + c.expiresAt}
          className={`rounded-xl px-3 py-2 text-white text-xs backdrop-blur-md bg-gradient-to-r ${TIER_GRADIENT[c.gift.tier?.toLowerCase() || 'classic']} border border-white/20 shadow-lg animate-[slideIn_0.3s_ease-out]`}
        >
          <div className="flex items-center gap-2">
            <GiftAnimatedIcon icon={c.gift.icon} lottieUrl={c.gift.lottieUrl} size={28} alt={c.gift.name} />
            <div className="flex-1 min-w-0">
              <div className="truncate font-semibold">{c.sender.username}</div>
              <div className="truncate opacity-80">→ {c.receiver.username}</div>
            </div>
            <span className="font-bold text-sm">x{c.count}</span>
          </div>
        </div>
      ))}
    </div>
  )
}
