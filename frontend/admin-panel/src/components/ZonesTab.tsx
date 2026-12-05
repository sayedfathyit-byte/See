import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Plus, Trash2, Pencil, Check } from 'lucide-react';

export default function ZonesTab({ zones }: { zones: any[] }) {
  const qc = useQueryClient();
  const [nameAr, setNameAr] = useState('');
  const [icon, setIcon] = useState('💬');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [editingId, setEditingId] = useState('');
  const [notice, setNotice] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      if (editingId) {
        await api.put(`/admin/zones/${editingId}`, { nameAr, icon, displayOrder: Number(displayOrder) });
        setNotice('تم تحديث القسم بنجاح ✓');
      } else {
        await api.post('/admin/zones', { nameAr, icon, displayOrder: Number(displayOrder) });
        setNotice('تمت إضافة القسم بنجاح ✓');
      }
      setEditingId('');
      setNameAr('');
      setIcon('💬');
      setDisplayOrder('0');
      qc.invalidateQueries({ queryKey: ['admin-zones'] });
    } catch (err: any) {
      setNotice(err.response?.data?.message || 'تعذر حفظ القسم');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">أقسام الغرف ({zones.length})</h2>
        <p className="text-xs text-slate-400 mt-1">تنظيم أقسام الدردشة الظاهرة للزوار في الصفحة الرئيسية.</p>
      </div>

      <form onSubmit={handleSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input required value={nameAr} onChange={(e) => setNameAr(e.target.value)} placeholder="اسم القسم بالعربية" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <input value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="أيقونة (💬)" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <input type="number" value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} placeholder="الترتيب" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
        <div className="flex gap-2">
          <button type="submit" className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl px-4 py-2 text-sm flex items-center justify-center gap-1.5">
            {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'حفظ' : 'إضافة قسم'}
          </button>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(''); setNameAr(''); setIcon('💬'); setDisplayOrder('0'); }} className="px-3 rounded-xl bg-slate-800 text-xs">
              إلغاء
            </button>
          )}
        </div>
      </form>

      {notice && <div className="p-3 rounded-xl bg-slate-900 border border-amber-500/30 text-amber-300 text-xs font-bold">{notice}</div>}

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-800/70 text-slate-300 text-xs">
            <tr><th className="p-3.5">الأيقونة</th><th className="p-3.5">اسم القسم</th><th className="p-3.5">الترتيب</th><th className="p-3.5">عدد الغرف</th><th className="p-3.5">إجراءات</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {zones.map((z: any) => (
              <tr key={z.id}>
                <td className="p-3.5 text-xl">{z.icon || '💬'}</td>
                <td className="p-3.5 font-bold">{z.nameAr}</td>
                <td className="p-3.5 text-slate-400">{z.displayOrder}</td>
                <td className="p-3.5 text-sky-400 font-bold">{z._count?.rooms ?? 0}</td>
                <td className="p-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(z.id);
                      setNameAr(z.nameAr);
                      setIcon(z.icon || '💬');
                      setDisplayOrder(String(z.displayOrder ?? 0));
                    }}
                    className="p-1.5 rounded-lg bg-amber-500/15 text-amber-300"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`حذف القسم "${z.nameAr}"؟`)) return;
                      try {
                        await api.delete(`/admin/zones/${z.id}`);
                        qc.invalidateQueries({ queryKey: ['admin-zones'] });
                      } catch (err: any) {
                        alert(err.response?.data?.message || 'لا يمكن حذف القسم');
                      }
                    }}
                    className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
