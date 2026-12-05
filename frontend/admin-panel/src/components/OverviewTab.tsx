import { Users, Radio, Shield, Gift, Flag, Coins } from 'lucide-react';

export default function OverviewTab({
  overview,
  onNavigate,
}: {
  overview: any;
  onNavigate: (tab: 'overview' | 'rooms' | 'users' | 'gifts' | 'reports' | 'zones') => void;
}) {
  const s = overview?.stats || {};
  const cards = [
    { label: 'أصحاب الملفات', value: s.totalUsers ?? 0, icon: Users, color: 'text-amber-400', tab: 'users' as const },
    { label: 'الغرف النشطة / الكل', value: `${s.activeRooms ?? 0} / ${s.totalRooms ?? 0}`, icon: Radio, color: 'text-sky-400', tab: 'rooms' as const },
    { label: 'الروتات والمالكون', value: s.totalRoots ?? 0, icon: Shield, color: 'text-indigo-400', tab: 'rooms' as const },
    { label: 'الهدايا المفعلة', value: `${s.activeGifts ?? 0} / ${s.totalGifts ?? 0}`, icon: Gift, color: 'text-fuchsia-400', tab: 'gifts' as const },
    { label: 'بلاغات بانتظار المراجعة', value: s.pendingReports ?? 0, icon: Flag, color: 'text-rose-400', tab: 'reports' as const },
    { label: 'إجمالي العملات المتداولة', value: (s.totalCoins ?? 0).toLocaleString(), icon: Coins, color: 'text-emerald-400', tab: 'users' as const },
  ];

  const recentReports = overview?.recentReports || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">نظرة عامة على المنصة</h2>
        <p className="text-xs text-slate-400 mt-1">متابعة لحظية للغرف، الملفات، الهدايا، والبلاغات الذكية.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c, idx) => {
          const Icon = c.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onNavigate(c.tab)}
              className="text-right bg-slate-900 hover:bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 transition flex items-center justify-between"
            >
              <div>
                <div className="text-xs text-slate-400 mb-1">{c.label}</div>
                <div className={`text-2xl font-extrabold ${c.color}`}>{c.value}</div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-slate-800/80 flex items-center justify-center">
                <Icon className={`w-5 h-5 ${c.color}`} />
              </div>
            </button>
          );
        })}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-rose-400 flex items-center gap-2">
            <Flag className="w-4 h-4" /> أحدث البلاغات الذكية المعلقة
          </h3>
          <button type="button" onClick={() => onNavigate('reports')} className="text-xs text-amber-400 hover:underline font-bold">
            عرض الكل ←
          </button>
        </div>
        {recentReports.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">لا توجد بلاغات معلقة حالياً 🎉</p>
        ) : (
          <div className="divide-y divide-slate-800">
            {recentReports.map((r: any) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-white">{r.reportedName}</span>
                  <span className="text-slate-400"> في غرفة </span>
                  <span className="text-sky-400 font-bold">{r.room?.title || '—'}</span>
                  <span className="text-slate-500"> • {r.reason}</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 font-bold">{r.sourceType}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
