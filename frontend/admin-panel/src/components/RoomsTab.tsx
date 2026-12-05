import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Plus, KeyRound, Trash2, Pencil, Star, Power, Search } from 'lucide-react';

export default function RoomsTab({ rooms, zones }: { rooms: any[]; zones: any[] }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomTopic, setNewRoomTopic] = useState('');
  const [newRoomZone, setNewRoomZone] = useState(zones[0]?.id || 'zone-general');
  const [newRoomPlan, setNewRoomPlan] = useState('GOLD');
  const [newRoomOwner, setNewRoomOwner] = useState('');
  const [newRoomOwnerPass, setNewRoomOwnerPass] = useState('');
  const [roomNotice, setRoomNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editingRoom, setEditingRoom] = useState<any>(null);
  const [selectedRoomForRoots, setSelectedRoomForRoots] = useState<any>(null);
  const [newRootUser, setNewRootUser] = useState('');
  const [newRootPass, setNewRootPass] = useState('');
  const [newRootRank, setNewRootRank] = useState('ROOT');
  const [newRootGirl, setNewRootGirl] = useState(false);

  const { data: roomRoots = [], refetch: refetchRoots } = useQuery({
    queryKey: ['room-roots', selectedRoomForRoots?.id],
    enabled: Boolean(selectedRoomForRoots?.id),
    queryFn: async () => (await api.get(`/admin/rooms/${selectedRoomForRoots.id}/accounts`)).data,
  });

  const createRoomMut = useMutation({
    mutationFn: async () =>
      api.post('/admin/rooms', {
        title: newRoomTitle.trim(),
        topic: newRoomTopic.trim(),
        zoneId: newRoomZone || zones[0]?.id || 'zone-general',
        planId: newRoomPlan,
        ownerUsername: newRoomOwner.trim() || undefined,
        ownerPassword: newRoomOwnerPass || undefined,
      }),
    onSuccess: () => {
      setNewRoomTitle('');
      setNewRoomTopic('');
      setNewRoomOwner('');
      setNewRoomOwnerPass('');
      setRoomNotice({ type: 'success', text: 'تم إنشاء الغرفة بنجاح ✓' });
      setTimeout(() => setRoomNotice(null), 4000);
      qc.invalidateQueries({ queryKey: ['admin-rooms'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: any) => {
      setRoomNotice({ type: 'error', text: err?.response?.data?.message || 'فشل إنشاء الغرفة' });
    },
  });

  const filteredRooms = rooms.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.title?.toLowerCase().includes(q) ||
      r.owner?.username?.toLowerCase().includes(q) ||
      r.zone?.nameAr?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">إدارة الغرف والروتات ({rooms.length})</h2>
          <p className="text-xs text-slate-400 mt-1">أنشئ الغرف، عدّل إعداداتها، فعّل التمييز أو الإغلاق المؤقت، وأدر حسابات الروت والمالكين.</p>
        </div>
        <div className="relative w-64">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الغرفة أو المالك..."
            className="w-full bg-slate-900 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Create Room */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (newRoomTitle.trim()) createRoomMut.mutate();
        }}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-3"
      >
        <input required value={newRoomTitle} onChange={(e) => setNewRoomTitle(e.target.value)} placeholder="اسم الغرفة" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <input value={newRoomTopic} onChange={(e) => setNewRoomTopic(e.target.value)} placeholder="وصف الغرفة (اختياري)" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <input value={newRoomOwner} onChange={(e) => setNewRoomOwner(e.target.value)} placeholder="حساب المالك (اختياري)" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <input type="password" value={newRoomOwnerPass} onChange={(e) => setNewRoomOwnerPass(e.target.value)} placeholder="باسورد المالك (اختياري)" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <select value={newRoomZone} onChange={(e) => setNewRoomZone(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm">
          {zones.map((z: any) => <option key={z.id} value={z.id}>{z.nameAr}</option>)}
        </select>
        <select value={newRoomPlan} onChange={(e) => setNewRoomPlan(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm">
          <option value="SILVER">فضية (40)</option>
          <option value="GOLD">ذهبية (70)</option>
          <option value="FEATURED">مميزة (500)</option>
        </select>
        <button type="submit" disabled={createRoomMut.isPending} className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold rounded-xl px-4 py-2 text-sm flex items-center justify-center gap-1.5">
          <Plus className="w-4 h-4" />{createRoomMut.isPending ? 'جاري الإنشاء...' : 'إنشاء غرفة'}
        </button>
      </form>

      {roomNotice && (
        <div className={`p-3 rounded-xl border text-xs font-bold ${roomNotice.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
          {roomNotice.text}
        </div>
      )}

      {/* Rooms Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-800/70 text-slate-300 text-xs">
            <tr>
              <th className="p-3.5">الغرفة</th>
              <th className="p-3.5">المالك</th>
              <th className="p-3.5">القسم / الخطة</th>
              <th className="p-3.5">المتواجدون</th>
              <th className="p-3.5">الحالة</th>
              <th className="p-3.5">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filteredRooms.map((r: any) => (
              <tr key={r.id} className={!r.isActive ? 'opacity-60' : ''}>
                <td className="p-3.5">
                  <div className="font-bold flex items-center gap-1.5">
                    {r.isFeatured && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />}
                    <span>{r.title}</span>
                  </div>
                  {r.topic && <div className="text-[11px] text-slate-400 truncate max-w-[220px]">{r.topic}</div>}
                </td>
                <td className="p-3.5 text-amber-400">{r.owner?.username || '—'}</td>
                <td className="p-3.5 text-xs text-slate-300">
                  <div>{r.zone?.nameAr || '-'}</div>
                  <div className="text-slate-500">{r.planId || 'GOLD'}</div>
                </td>
                <td className="p-3.5">{r._count?.participants ?? 0} / {r.capacity}</td>
                <td className="p-3.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.put(`/admin/rooms/${r.id}`, { isActive: !r.isActive });
                      qc.invalidateQueries({ queryKey: ['admin-rooms'] });
                      qc.invalidateQueries({ queryKey: ['admin-overview'] });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                      r.isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    {r.isActive ? 'نشطة' : 'مغلقة'}
                  </button>
                </td>
                <td className="p-3.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setEditingRoom({ ...r, zoneId: r.zoneId || zones[0]?.id || '' })}
                      className="p-1.5 rounded-lg bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                      title="تعديل الغرفة"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setSelectedRoomForRoots(r)}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 text-indigo-300 text-xs font-bold flex items-center gap-1"
                    >
                      <KeyRound className="w-3.5 h-3.5" />الروتات
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirm(`حذف الغرفة "${r.title}" نهائياً؟`)) return;
                        await api.delete(`/admin/rooms/${r.id}`);
                        qc.invalidateQueries({ queryKey: ['admin-rooms'] });
                        qc.invalidateQueries({ queryKey: ['admin-overview'] });
                      }}
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Edit Room Modal */}
      {editingRoom && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.put(`/admin/rooms/${editingRoom.id}`, {
                title: editingRoom.title,
                topic: editingRoom.topic,
                welcomeMessage: editingRoom.welcomeMessage,
                zoneId: editingRoom.zoneId,
                planId: editingRoom.planId,
                capacity: Number(editingRoom.capacity),
                isFeatured: Boolean(editingRoom.isFeatured),
                isActive: Boolean(editingRoom.isActive),
              });
              setEditingRoom(null);
              qc.invalidateQueries({ queryKey: ['admin-rooms'] });
              qc.invalidateQueries({ queryKey: ['admin-overview'] });
            }}
            className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-amber-400">تعديل إعدادات الغرفة</h3>
              <button type="button" onClick={() => setEditingRoom(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">اسم الغرفة</label>
                <input required value={editingRoom.title || ''} onChange={(e) => setEditingRoom({ ...editingRoom, title: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">السعة القصوى</label>
                <input type="number" min={10} max={2000} value={editingRoom.capacity || 70} onChange={(e) => setEditingRoom({ ...editingRoom, capacity: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">القسم</label>
                <select value={editingRoom.zoneId || ''} onChange={(e) => setEditingRoom({ ...editingRoom, zoneId: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm">
                  {zones.map((z: any) => <option key={z.id} value={z.id}>{z.nameAr}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">الخطة</label>
                <select value={editingRoom.planId || 'GOLD'} onChange={(e) => setEditingRoom({ ...editingRoom, planId: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm">
                  <option value="SILVER">فضية</option>
                  <option value="GOLD">ذهبية</option>
                  <option value="FEATURED">مميزة</option>
                </select>
              </div>
            </div>
            <div className="text-xs">
              <label className="block text-slate-400 mb-1">وصف الغرفة</label>
              <input value={editingRoom.topic || ''} onChange={(e) => setEditingRoom({ ...editingRoom, topic: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
            </div>
            <div className="text-xs">
              <label className="block text-slate-400 mb-1">رسالة الترحيب التلقائية</label>
              <textarea rows={2} value={editingRoom.welcomeMessage || ''} onChange={(e) => setEditingRoom({ ...editingRoom, welcomeMessage: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
            </div>
            <div className="flex items-center gap-6 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(editingRoom.isFeatured)} onChange={(e) => setEditingRoom({ ...editingRoom, isFeatured: e.target.checked })} /><span>غرفة مميزة ⭐</span></label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(editingRoom.isActive)} onChange={(e) => setEditingRoom({ ...editingRoom, isActive: e.target.checked })} /><span>الغرفة مفتوحة ونشطة</span></label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingRoom(null)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold">إلغاء</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">حفظ التغييرات</button>
            </div>
          </form>
        </div>
      )}

      {/* Roots Modal */}
      {selectedRoomForRoots && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">روتات غرفة: {selectedRoomForRoots.title}</h3>
              <button onClick={() => setSelectedRoomForRoots(null)} className="text-slate-400 hover:text-white">إغلاق ✕</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post(`/admin/rooms/${selectedRoomForRoots.id}/accounts`, {
                  username: newRootUser,
                  password: newRootPass,
                  rank: newRootRank,
                  isMasterGirl: newRootGirl,
                });
                setNewRootUser('');
                setNewRootPass('');
                refetchRoots();
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2"
            >
              <input required value={newRootUser} onChange={(e) => setNewRootUser(e.target.value)} placeholder="اسم الدخول" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs" />
              <input type="password" required minLength={4} value={newRootPass} onChange={(e) => setNewRootPass(e.target.value)} placeholder="كلمة المرور" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs" />
              <select value={newRootRank} onChange={(e) => setNewRootRank(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs">
                <option value="MASTER_ROOT">ماستر</option>
                <option value="ROOT">روت</option>
              </select>
              <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={newRootGirl} onChange={(e) => setNewRootGirl(e.target.checked)} /><span>بنات 🌸</span></label>
              <button type="submit" className="bg-indigo-600 rounded-lg px-3 py-2 text-xs font-bold">إضافة</button>
            </form>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-800">
              {roomRoots.map((acc: any) => (
                <div key={acc.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <span className="font-bold">{acc.username} {acc.isMasterGirl ? '🌸' : ''}</span>
                  <div className="flex items-center gap-2">
                    <select
                      defaultValue={acc.rank}
                      onChange={async (e) => {
                        await api.put(`/admin/rooms/accounts/${acc.id}`, { rank: e.target.value });
                        refetchRoots();
                      }}
                      className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-cyan-400"
                    >
                      <option value="OWNER">مالك</option>
                      <option value="MASTER_ROOT">ماستر</option>
                      <option value="ROOT">روت</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const pw = prompt(`كلمة مرور جديدة لـ ${acc.username}:`);
                        if (pw && pw.length >= 4) {
                          await api.put(`/admin/rooms/accounts/${acc.id}`, { password: pw });
                          alert('تم التحديث');
                        }
                      }}
                      className="px-2 py-1 bg-slate-800 rounded text-amber-400 text-xs"
                    >
                      🔑
                    </button>
                    <button onClick={async () => { await api.delete(`/admin/rooms/accounts/${acc.id}`); refetchRoots(); }} className="text-rose-400 text-xs">حذف</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
