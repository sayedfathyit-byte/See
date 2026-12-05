import { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { api } from '../api/client';

export interface SmartReportTarget {
  reportedUserId: string;
  reportedName: string;
  sourceType: 'PUBLIC' | 'PRIVATE' | 'PROFILE';
  messageText: string;
  contextMessages: Array<{ senderName: string; text: string; createdAt?: string }>;
}

const REASONS = [
  { id: 'ABUSE', label: 'إساءة أو شتم' },
  { id: 'SPAM', label: 'سبام وتكرار مزعج' },
  { id: 'SUSPICIOUS_LINK', label: 'روابط أو إعلانات مشبوهة' },
  { id: 'INAPPROPRIATE', label: 'محتوى غير لائق' },
  { id: 'HARASSMENT', label: 'إزعاج في الخاص' },
  { id: 'OTHER', label: 'سبب آخر' },
];

export function SmartReportModal({
  roomId,
  target,
  onClose,
  onSubmitted,
}: {
  roomId: string;
  target: SmartReportTarget | null;
  onClose: () => void;
  onSubmitted?: () => void;
}) {
  const [reason, setReason] = useState('ABUSE');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!target) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/rooms/${roomId}/reports`, {
        reportedUserId: target.reportedUserId,
        reportedName: target.reportedName,
        sourceType: target.sourceType,
        messageText: target.messageText,
        contextMessages: target.contextMessages.slice(-5),
        reason,
        details: details.trim() || undefined,
      });
      onSubmitted?.();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'تعذر إرسال البلاغ');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] bg-black/70 flex items-center justify-center p-3" onClick={onClose}>
      <form
        dir="rtl"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#111315] text-slate-100 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden"
      >
        <div className="h-12 bg-rose-900/70 px-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm text-white">
            <Flag className="w-4 h-4 text-rose-300" />
            <span>إبلاغ ذكي عن: {target.reportedName}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {error && <div className="p-2 rounded-lg bg-rose-500/15 text-rose-300 text-xs">{error}</div>}

          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <div className="text-[11px] font-bold text-slate-400">الرسالة المُبلّغ عنها:</div>
            <div className="text-xs text-slate-100 break-words">{target.messageText}</div>
            {target.contextMessages.length > 0 && (
              <div className="text-[10px] text-sky-400 pt-1">
                سيتم إرفاق آخر {Math.min(5, target.contextMessages.length)} رسائل سابقة تلقائياً لمساعدة المشرفين.
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-300">سبب البلاغ:</div>
            <div className="grid grid-cols-2 gap-1.5">
              {REASONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReason(r.id)}
                  className={`px-2.5 py-2 rounded-xl text-xs font-bold border text-right transition ${
                    reason === r.id
                      ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">تفاصيل إضافية (اختياري):</label>
            <textarea
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="اكتب أي توضيح للإدارة..."
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-300">
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50"
            >
              {submitting ? 'جاري الإرسال...' : 'إرسال البلاغ للإدارة'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
