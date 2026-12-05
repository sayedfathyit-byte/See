import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Flag, CheckCircle, XCircle, Ban } from 'lucide-react';

export default function ReportsTab() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'RESOLVED' | 'DISMISSED' | 'ALL'>('PENDING');

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['admin-reports', statusFilter],
    queryFn: async () => (await api.get(`/admin/reports?status=${statusFilter}`)).data,
  });

  const handleAction = async (id: string, status: 'RESOLVED' | 'DISMISSED', banReportedUser = false) => {
    await api.put(`/admin/reports/${id}`, { status, banReportedUser });
    qc.invalidateQueries({ queryKey: ['admin-reports'] });
    qc.invalidateQueries({ queryKey: ['admin-overview'] });
    qc.invalidateQueries({ queryKey: ['admin-users'] });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Flag className="w-6 h-6 text-rose-400" /> مركز البلاغات الذكية
          </h2>
          <p className="text-xs text-slate-400 mt-1">مراجعة البلاغات الواردة من الرسائل العامة والخاصة والملفات الشخصية واتخاذ إجراء فوري.</p>
        </div>
        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs">
          {[
            { id: 'PENDING', label: 'معلقة' },
            { id: 'RESOLVED', label: 'تمت المعالجة' },
            { id: 'DISMISSED', label: 'مرفوضة' },
            { id: 'ALL', label: 'الكل' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatusFilter(s.id as any)}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${
                statusFilter === s.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <div className="p-8 text-center text-slate-400 text-sm">جاري التحميل...</div>
        ) : reports.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-500 text-sm">
            لا توجد بلاغات في هذه القائمة.
          </div>
        ) : (
          reports.map((r: any) => (
            <div key={r.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 font-bold">{r.reason}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">{r.sourceType}</span>
                  <span className="text-slate-400">الغرفة: <b className="text-sky-400">{r.room?.title || '—'}</b></span>
                  <span className="text-slate-400">المُبلَّغ عنه: <b className="text-white">{r.reportedName}</b></span>
                  <span className="text-slate-400">المُبلِّغ: <b className="text-amber-300">{r.reporter?.displayName || '—'}</b></span>
                </div>
                <span className="text-[11px] text-slate-500">{new Date(r.createdAt).toLocaleString('ar-EG')}</span>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-xs text-slate-200">
                <div className="text-[10px] text-slate-500 mb-1">نص الرسالة / المحتوى:</div>
                <p className="whitespace-pre-wrap">{r.messageText}</p>
                {r.details && <p className="mt-2 text-amber-300/90">تفاصيل إضافية: {r.details}</p>}
              </div>

              {r.status === 'PENDING' && (
                <div className="flex flex-wrap items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => handleAction(r.id, 'DISMISSED', false)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" /> تجاهل البلاغ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(r.id, 'RESOLVED', false)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold flex items-center gap-1"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> اعتماد وإغلاق
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`حظر الحساب "${r.reportedName}" وإغلاق البلاغ؟`)) {
                        handleAction(r.id, 'RESOLVED', true);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1"
                  >
                    <Ban className="w-3.5 h-3.5" /> حظر المستخدم + إغلاق
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
