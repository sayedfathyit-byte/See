import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Plus, Ban, CheckCircle, Trash2, KeyRound, Coins, Search } from 'lucide-react';

export default function UsersTab({ users }: { users: any[] }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [badgeFilter, setBadgeFilter] = useState('ALL');
  const [newUserForm, setNewUserForm] = useState({ username: '', password: '', nameBadge: 'ROYAL' });
  const [userNotice, setUserNotice] = useState('');
  const [topupTarget, setTopupTarget] = useState<any>(null);
  const [topupAmount, setTopupAmount] = useState('1000');
  const [topupNote, setTopupNote] = useState('منحة عملات من الإدارة');
  const [topupError, setTopupError] = useState('');
  const [topupSaving, setTopupSaving] = useState(false);

  const filtered = users.filter((u) => {
    const matchesBadge = badgeFilter === 'ALL' || u.nameBadge === badgeFilter;
    const q = search.trim().toLowerCase();
    const matchesQ = !q || u.username?.toLowerCase().includes(q) || u.displayName?.toLowerCase().includes(q);
    return matchesBadge && matchesQ;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">إدارة الملفات الشخصية ({users.length})</h2>
          <p className="text-xs text-slate-400 mt-1">إنشاء وتعديل حسابات أصحاب الملفات، شحن العملات، وتغيير كلمات المرور أو الحظر.</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={badgeFilter} onChange={(e) => setBadgeFilter(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs">
            <option value="ALL">كل الشارات</option>
            <option value="ROYAL">👑 ملكي</option>
            <option value="GOLD">🥇 ذهبي</option>
            <option value="SILVER">🥈 فضي</option>
          </select>
          <div className="relative w-56">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم المستخدم..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs"
            />
          </div>
        </div>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setUserNotice('');
          try {
            await api.post('/admin/users', newUserForm);
            setNewUserForm({ username: '', password: '', nameBadge: 'ROYAL' });
            setUserNotice('تم إنشاء الحساب بملف بنجاح ✓');
            qc.invalidateQueries({ queryKey: ['admin-users'] });
            qc.invalidateQueries({ queryKey: ['admin-overview'] });
          } catch (err: any) {
            setUserNotice(err.response?.data?.message || 'تعذر الإنشاء');
          }
        }}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3"
      >
        <input required value={newUserForm.username} onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })} placeholder="الاسم (الدخول والمعروض)" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <input type="password" required minLength={4} value={newUserForm.password} onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })} placeholder="كلمة المرور (4+)" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <select value={newUserForm.nameBadge} onChange={(e) => setNewUserForm({ ...newUserForm, nameBadge: e.target.value })} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-amber-400">
          <option value="ROYAL">👑 ملف ملكي</option>
          <option value="GOLD">🥇 ملف ذهبي</option>
          <option value="SILVER">🥈 ملف فضي</option>
        </select>
        <button type="submit" className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl px-4 py-2 text-sm flex items-center justify-center gap-1.5">
          <Plus className="w-4 h-4" />إنشاء حساب
        </button>
      </form>

      {userNotice && <div className="p-3 rounded-xl bg-slate-900 border border-amber-500/40 text-amber-300 text-xs font-bold">{userNotice}</div>}

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-800/70 text-slate-300 text-xs">
            <tr>
              <th className="p-3.5">الاسم</th>
              <th className="p-3.5">الملف</th>
              <th className="p-3.5">الرصيد</th>
              <th className="p-3.5">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filtered.map((u: any) => (
              <tr key={u.id}>
                <td className="p-3.5 font-bold">
                  <div className="flex items-center gap-1.5">
                    <span>{u.username}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextName = prompt(`تعديل الاسم لـ ${u.username}:`, u.username);
                        if (nextName?.trim()) {
                          try {
                            await api.put(`/admin/users/${u.id}/name`, { displayName: nextName.trim() });
                            qc.invalidateQueries({ queryKey: ['admin-users'] });
                          } catch (err: any) {
                            alert(err.response?.data?.message || 'تعذر تعديل الاسم');
                          }
                        }
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-400 text-[10px]"
                    >
                      ✏️
                    </button>
                  </div>
                </td>
                <td className="p-3.5">
                  <select
                    value={u.nameBadge || 'NONE'}
                    onChange={async (e) => {
                      await api.put(`/admin/users/${u.id}/badge`, { nameBadge: e.target.value });
                      qc.invalidateQueries({ queryKey: ['admin-users'] });
                    }}
                    className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-amber-300"
                  >
                    <option value="NONE">بدون ملف</option>
                    <option value="ROYAL">👑 ملكي</option>
                    <option value="GOLD">🥇 ذهبي</option>
                    <option value="SILVER">🥈 فضي</option>
                  </select>
                </td>
                <td className="p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-amber-400 text-xs">{(u.coinsBalance ?? 0).toLocaleString()} 🪙</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTopupTarget(u);
                        setTopupAmount('1000');
                        setTopupNote('منحة عملات من الإدارة');
                        setTopupError('');
                      }}
                      className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold flex items-center gap-1"
                    >
                      <Coins className="w-3 h-3" /> شحن / خصم
                    </button>
                  </div>
                </td>
                <td className="p-3.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const pw = prompt(`كلمة مرور جديدة للحساب ${u.username} (4 أحرف على الأقل):`);
                        if (!pw || pw.length < 4) return;
                        try {
                          await api.put(`/admin/users/${u.id}/password`, { password: pw });
                          alert('تم تحديث كلمة المرور ✓');
                        } catch (err: any) {
                          alert(err.response?.data?.message || 'تعذر التحديث');
                        }
                      }}
                      title="تغيير كلمة المرور"
                      className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={async () => {
                        await api.put(`/admin/users/${u.id}/${u.isBanned ? 'unban' : 'ban'}`);
                        qc.invalidateQueries({ queryKey: ['admin-users'] });
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${u.isBanned ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}
                    >
                      {u.isBanned ? <CheckCircle className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                      {u.isBanned ? 'فك الحظر' : 'حظر'}
                    </button>
                    <button
                      onClick={async () => {
                        if (confirm(`حذف ${u.username}؟`)) {
                          try {
                            await api.delete(`/admin/users/${u.id}`);
                            qc.invalidateQueries({ queryKey: ['admin-users'] });
                          } catch (err: any) {
                            alert(err.response?.data?.message || 'غير مسموح');
                          }
                        }
                      }}
                      className="p-1.5 rounded bg-rose-500/10 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Coins Topup Modal */}
      {topupTarget && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTopupError('');
              const amount = Number(topupAmount);
              if (!Number.isFinite(amount) || amount === 0) {
                setTopupError('أدخل كمية صحيحة');
                return;
              }
              setTopupSaving(true);
              try {
                await api.post('/gifts/admin/topup', { userId: topupTarget.id, amount, note: topupNote });
                setTopupTarget(null);
                setUserNotice(`تم منح ${amount} عملة لـ ${topupTarget.username} بنجاح ✓`);
                qc.invalidateQueries({ queryKey: ['admin-users'] });
                qc.invalidateQueries({ queryKey: ['admin-overview'] });
              } catch (err: any) {
                setTopupError(err.response?.data?.message || 'تعذر منح العملات');
              } finally {
                setTopupSaving(false);
              }
            }}
            className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-amber-400">منح / تعديل رصيد: {topupTarget.username}</h3>
            <div className="text-xs text-slate-400">الرصيد الحالي: <b className="text-white">{topupTarget.coinsBalance ?? 0} 🪙</b></div>
            {topupError && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
                {topupError}
              </div>
            )}
            <div>
              <label className="block text-xs text-slate-400 mb-1">الكمية (موجب للإضافة، سالب للخصم)</label>
              <input required type="number" value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
              <div className="flex gap-1.5 mt-2">
                {[500, 1000, 5000, 10000].map((v) => (
                  <button key={v} type="button" onClick={() => setTopupAmount(String(v))} className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 font-bold">
                    +{v}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">ملاحظة</label>
              <input value={topupNote} onChange={(e) => setTopupNote(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTopupTarget(null)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold">إلغاء</button>
              <button type="submit" disabled={topupSaving} className="px-5 py-2 rounded-xl bg-amber-500 disabled:opacity-50 text-slate-950 text-xs font-bold">
                {topupSaving ? 'جاري المنح...' : 'تأكيد التحويل'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
