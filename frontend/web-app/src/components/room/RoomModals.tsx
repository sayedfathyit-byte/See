import { useEffect, useState } from 'react';
import { DEFAULT_RANK_PERMISSIONS, PERMISSION_OPTIONS } from '../../data/permissions';
import { RANK_INFO } from './roomConstants';

export function VoteModal({
  open,
  onClose,
  onStartVote,
}: {
  open: boolean;
  onClose: () => void;
  onStartVote: (question: string, options: string[]) => void;
}) {
  const [question, setQuestion] = useState('');
  const [optionsText, setOptionsText] = useState('نعم\nلا');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const opts = optionsText.split('\n').map((s) => s.trim()).filter(Boolean);
          if (question.trim() && opts.length >= 2) {
            onStartVote(question.trim(), opts);
            setQuestion('');
            onClose();
          }
        }}
        className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-xl p-5 space-y-3"
      >
        <h3 className="font-bold text-sm">بدء تصويت جديد</h3>
        <input required value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="سؤال التصويت..." className="w-full border rounded px-3 py-2 text-xs bg-transparent" />
        <textarea rows={3} value={optionsText} onChange={(e) => setOptionsText(e.target.value)} className="w-full border rounded px-3 py-2 text-xs bg-transparent" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs">إلغاء</button>
          <button type="submit" className="px-4 py-1.5 rounded bg-[#2596be] text-white text-xs font-bold">بدء</button>
        </div>
      </form>
    </div>
  );
}

export function BroadcastModal({
  open,
  onClose,
  onSendBroadcast,
}: {
  open: boolean;
  onClose: () => void;
  onSendBroadcast: (message: string) => void;
}) {
  const [text, setText] = useState('');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) {
            onSendBroadcast(text.trim());
            setText('');
            onClose();
          }
        }}
        className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-xl p-5 space-y-3"
      >
        <h3 className="font-bold text-sm">إرسال إذاعة للغرفة</h3>
        <textarea rows={3} required value={text} onChange={(e) => setText(e.target.value)} placeholder="نص الإذاعة..." className="w-full border rounded px-3 py-2 text-xs bg-transparent" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs">إلغاء</button>
          <button type="submit" className="px-4 py-1.5 rounded bg-[#2596be] text-white text-xs font-bold">إرسال</button>
        </div>
      </form>
    </div>
  );
}

export function RankModal({
  target,
  myPower,
  rankChoice,
  rankCustomPerms,
  setRankChoice,
  setRankCustomPerms,
  onClose,
  onSave,
}: {
  target: any;
  myPower: number;
  rankChoice: string;
  rankCustomPerms: string[];
  setRankChoice: (r: string) => void;
  setRankCustomPerms: React.Dispatch<React.SetStateAction<string[]>>;
  onClose: () => void;
  onSave: (password?: string) => void;
}) {
  const [rankPassword, setRankPassword] = useState('');
  const targetUserId = target?.userId;
  const isGuestAccount = Boolean(target?.user?.username?.startsWith('guest_'));
  useEffect(() => setRankPassword(''), [targetUserId]);
  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div dir="rtl" className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl p-5 space-y-3 border border-slate-700 max-h-[90vh] overflow-y-auto">
        <h3 className="font-bold text-sm">تغيير رتبة وصلاحيات: {target.user?.displayName || target.user?.username}</h3>
        <input
          type="password"
          value={rankPassword}
          onChange={(e) => setRankPassword(e.target.value)}
          disabled={!isGuestAccount || rankChoice === 'GUEST'}
          placeholder={isGuestAccount ? 'كلمة مرور الزائر (4+ أحرف عند أول ترقية)' : 'مقفولة: الدخول بكلمة مرور الملف'}
          className="w-full border rounded px-2.5 py-1.5 text-xs bg-transparent disabled:opacity-60 disabled:cursor-not-allowed"
        />
        <div className="grid grid-cols-2 gap-1.5">
          {['MASTER_ROOT', 'SUPER_ADMIN', 'ADMIN', 'MEMBER', 'GUEST'].filter((rk) => (RANK_INFO[rk]?.power ?? 0) < myPower).map((rk) => (
            <button
              key={rk}
              type="button"
              onClick={() => {
                setRankChoice(rk);
                setRankCustomPerms(DEFAULT_RANK_PERMISSIONS[rk] || []);
                if (rk === 'GUEST') setRankPassword('');
              }}
              className={`text-right px-3 py-2 rounded border text-xs font-bold flex justify-between ${rankChoice === rk ? 'bg-[#2596be]/15 border-[#2596be]' : ''}`}
            >
              <span style={{ color: RANK_INFO[rk].hex }}>{RANK_INFO[rk].label}</span>
              {rankChoice === rk && <span>✓</span>}
            </button>
          ))}
        </div>
        {rankChoice !== 'GUEST' && (
          <div className="space-y-2 pt-2 border-t text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold">الصلاحيات المحددة:</span>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setRankCustomPerms([])} className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 font-bold text-[11px]">لون شرف فقط</button>
                <button type="button" onClick={() => setRankCustomPerms(DEFAULT_RANK_PERMISSIONS[rankChoice] || [])} className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-bold text-[11px]">افتراضي</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
              {PERMISSION_OPTIONS.map((p) => (
                <label key={p.key} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rankCustomPerms.includes(p.key)}
                    onChange={(e) => {
                      setRankCustomPerms((prev) => (e.target.checked ? [...prev, p.key] : prev.filter((x) => x !== p.key)));
                    }}
                  />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              if (isGuestAccount && rankChoice !== 'GUEST' && target.rank === 'GUEST' && rankPassword.trim().length < 4) {
                alert('كلمة مرور الزائر مطلوبة (4+ أحرف)');
                return;
              }
              onSave(isGuestAccount ? rankPassword.trim() || undefined : undefined);
              setRankPassword('');
            }}
            className="flex-1 py-2 rounded bg-[#2596be] text-white text-xs font-bold"
          >
            حفظ الرتبة والصلاحيات
          </button>
          <button type="button" onClick={() => { setRankPassword(''); onClose(); }} className="px-4 py-2 text-xs text-slate-500">إغلاق</button>
        </div>
      </div>
    </div>
  );
}

export function CoinTransferModal({
  target,
  balance,
  onClose,
  onConfirm,
}: {
  target: { id: string; name: string } | null;
  balance: number;
  onClose: () => void;
  onConfirm: (amount: number, note?: string) => void;
}) {
  const [amount, setAmount] = useState('50');
  const [note, setNote] = useState('');
  if (!target) return null;

  return (
    <div className="fixed inset-0 z-[85] bg-black/70 flex items-center justify-center p-3" onClick={onClose}>
      <form
        dir="rtl"
        onSubmit={(e) => {
          e.preventDefault();
          const amt = Math.floor(Number(amount));
          if (!Number.isFinite(amt) || amt < 1) return;
          onConfirm(amt, note.trim() || undefined);
          onClose();
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-700 p-4 space-y-3 shadow-2xl text-xs"
      >
        <h3 className="font-bold text-sm">🪙 منح عملات إلى المشرف: {target.name}</h3>
        <p className="text-slate-500">رصيدك الحالي: <b>{balance}</b> عملة</p>
        <input type="number" min={1} max={balance} required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="الكمية" className="w-full h-9 px-3 rounded border bg-transparent" />
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظة (اختياري)" className="w-full h-9 px-3 rounded border bg-transparent" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-slate-200 dark:bg-slate-800">إلغاء</button>
          <button type="submit" disabled={balance < 1} className="px-4 py-1.5 rounded bg-amber-500 text-white font-bold disabled:opacity-50">تأكيد المنح</button>
        </div>
      </form>
    </div>
  );
}
