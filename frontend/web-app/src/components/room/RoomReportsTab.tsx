import { useState } from 'react';
import { api } from '../../api/client';

export function RoomReportsTab({
  roomId,
  reports,
  onReload,
  onNotice,
}: {
  roomId: string;
  reports: any[];
  onReload: () => void;
  onNotice: (text: string, type?: 'success' | 'error') => void;
}) {
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  return (
    <div className="space-y-2.5">
      {reports.length === 0 && <div className="text-center text-slate-400 py-8">لا توجد بلاغات في هذه الغرفة</div>}
      {reports.map((r) => {
        const ctxList: Array<{ senderName: string; text: string }> = Array.isArray(r.context) ? r.context : [];
        const isExpanded = expandedReportId === r.id;
        return (
          <div key={r.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  r.status === 'PENDING' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                    : r.status === 'RESOLVED' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                    : 'bg-slate-500/20 text-slate-500'
                }`}>
                  {r.status === 'PENDING' ? 'قيد المراجعة' : r.status === 'RESOLVED' ? 'تمت المعالجة' : 'تم التجاهل'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold">{r.sourceType || 'PUBLIC'}</span>
                <span className="font-bold text-rose-600">{r.reason}</span>
              </div>
              <span className="text-[11px] text-slate-500">{new Date(r.createdAt).toLocaleString('ar-EG')}</span>
            </div>
            <div className="text-xs">
              <span className="text-slate-500">المُبلِّغ:</span> <b>{r.reporter?.displayName || 'عضو'}</b>
              <span className="mx-2 text-slate-400">←</span>
              <span className="text-slate-500">المُبلَّغ عنه:</span> <b className="text-rose-600">{r.reportedName || r.reportedUser?.displayName}</b>
            </div>
            <div className="p-2 rounded bg-white dark:bg-slate-900 border border-rose-500/30 text-xs break-words">
              {r.messageText}
              {r.details && <div className="text-[11px] text-slate-500 mt-1">ملاحظة: {r.details}</div>}
            </div>
            {ctxList.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setExpandedReportId(isExpanded ? null : r.id)}
                  className="text-[11px] font-bold text-[#2596be] underline"
                >
                  {isExpanded ? 'إخفاء السياق' : `عرض السياق (${ctxList.length} رسائل سابقة)`}
                </button>
                {isExpanded && (
                  <div className="mt-1.5 p-2 rounded bg-slate-100 dark:bg-slate-900/80 space-y-1 text-[11px] border border-slate-300 dark:border-slate-700">
                    {ctxList.map((m, idx) => (
                      <div key={idx}><b>{m.senderName}:</b> {m.text}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {r.status === 'PENDING' && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.post(`/rooms/${roomId}/management/bans`, {
                        userId: r.reportedUserId,
                        reason: `بلاغ (${r.reason})`,
                        durationMinutes: 1440,
                        banIpAndDevice: true,
                      });
                      await api.put(`/rooms/${roomId}/management/reports/${r.id}`, { status: 'RESOLVED', resolvedNote: 'تم الحظر من البلاغ' });
                      onReload();
                    } catch (err: any) { onNotice(err.response?.data?.message || 'تعذر التنفيذ', 'error'); }
                  }}
                  className="px-2.5 py-1 rounded bg-rose-600 text-white font-bold text-[11px]"
                >
                  حظر IP + جهاز
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.put(`/rooms/${roomId}/management/reports/${r.id}`, { status: 'RESOLVED' });
                    onReload();
                  }}
                  className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold text-[11px]"
                >
                  ✓ تمت المعالجة
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.put(`/rooms/${roomId}/management/reports/${r.id}`, { status: 'DISMISSED' });
                    onReload();
                  }}
                  className="px-2.5 py-1 rounded bg-slate-600 text-white font-bold text-[11px]"
                >
                  ✕ تجاهل
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
