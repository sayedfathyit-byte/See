import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { GiftAnimatedIcon } from './gifts/GiftAnimatedIcon'

interface Gift {
  id: string
  nameAr: string
  category: string
  price: number
  iconUrl?: string | null
  lottieUrl?: string | null
}

interface Props {
  open: boolean
  onClose: () => void
  roomId: string
  receiverId: string
  receiverName: string
  balance: number
  onSend: (giftId: string, quantity: number, note: string) => void
}

export default function GiftPickerModal({ open, onClose, roomId, receiverId, receiverName, balance, onSend }: Props) {
  const [gifts, setGifts] = useState<Gift[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    api.get('/gifts').then((r) => setGifts(r.data)).catch(() => {})
  }, [open])

  if (!open) return null

  const sel = gifts.find((g) => g.id === selected)
  const total = (sel?.price || 0) * quantity

  const handleSend = () => {
    if (!selected) return
    if (total > balance) return
    onSend(selected, quantity, note)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-2xl w-[90%] max-w-md p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-lg">🎁 إرسال هدية إلى {receiverName}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">✕</button>
        </div>
        <div className="text-sm text-slate-500 mb-3">رصيدك: {balance} عملة</div>

        <div className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto mb-3">
          {gifts.map((g) => (
            <button
              key={g.id}
              onClick={() => setSelected(g.id)}
              className={`relative p-3 rounded-2xl border text-center transition-all duration-200 hover:scale-105 hover:-translate-y-1 ${selected === g.id ? 'border-amber-400 ring-2 ring-amber-400/50 scale-105' : 'border-slate-200 dark:border-slate-700 hover:border-amber-300'}`}
              style={{
                background: selected === g.id
                  ? 'linear-gradient(135deg, rgba(251,191,36,0.15), rgba(245,158,11,0.1))'
                  : 'linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))',
              }}
            >
              <div className="flex items-center justify-center mb-1.5">
                <GiftAnimatedIcon icon={g.iconUrl} lottieUrl={g.lottieUrl} size={46} alt={g.nameAr} />
              </div>
              <div className="text-xs font-bold">{g.nameAr}</div>
              <div className="text-[10px] text-amber-600 font-semibold">{g.price} عملة</div>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 mb-3">
          <span className="text-xs font-bold">الكمية:</span>
          {[1, 5, 10].map((q) => (
            <button
              key={q}
              onClick={() => setQuantity(q)}
              className={`px-3 py-1 rounded-lg text-xs font-bold ${quantity === q ? 'bg-amber-500 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
            >
              x{q}
            </button>
          ))}
        </div>

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="رسالة إهداء (اختياري)"
          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm mb-3"
        />

        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">الإجمالي: {total} عملة</span>
          <button
            onClick={handleSend}
            disabled={!selected || total > balance || loading}
            className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold text-sm disabled:opacity-50"
          >
            {loading ? 'جاري الإرسال...' : 'إرسال 🎁'}
          </button>
        </div>
      </div>
    </div>
  )
}
