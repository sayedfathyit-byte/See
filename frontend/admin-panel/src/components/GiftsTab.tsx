import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Plus, Upload, Eye, Pencil, Trash2, Check, Power, Sparkles } from 'lucide-react';
import GiftPreviewModal, { LottieThumb, type GiftPreviewData } from './GiftPreviewModal';

const QUICK_EMOJIS = ['🌹', '☕', '💐', '💖', '🏆', '🏎️', '💍', '✈️', '💎', '🎆', '🐉', '🎁', '🏰', '👑'];

const EFFECT_PRESETS = [
  { value: 'classic', label: 'عادية — شريط كومبو سريع', defaultMs: 2000, badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  { value: 'premium', label: 'مميزة — مسرح وسط الشاشة + أشعة بنفسجية', defaultMs: 3500, badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30' },
  { value: 'vip', label: 'ملكية — مسرح ضخم + أشعة ذهبية + انفجار جزيئات', defaultMs: 5000, badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
] as const;

const emptyForm = {
  id: '',
  nameAr: '',
  category: 'classic' as 'classic' | 'premium' | 'vip',
  price: '10',
  iconUrl: '🎁',
  lottieUrl: '',
  durationMs: '2000',
  isConvertible: true,
  convertRate: '70',
  isActive: true,
};

export default function GiftsTab({ gifts }: { gifts: any[] }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewGift, setPreviewGift] = useState<GiftPreviewData | null>(null);

  const handleUploadLottie = async (file: File) => {
    setUploading(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await api.post('/uploads/lottie', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((f) => ({ ...f, lottieUrl: data.url }));
      setNotice({ type: 'ok', text: 'تم رفع ملف الحركة (Lottie JSON) بنجاح ✓' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.response?.data?.message || 'فشل رفع ملف Lottie JSON' });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const payload = {
      nameAr: form.nameAr.trim(),
      category: form.category,
      price: Number(form.price),
      iconUrl: form.iconUrl.trim() || '🎁',
      lottieUrl: form.lottieUrl.trim() || null,
      durationMs: Number(form.durationMs) || 2000,
      isConvertible: form.isConvertible,
      convertRate: Math.max(0, Math.min(1, Number(form.convertRate) / 100)),
      isActive: form.isActive,
    };
    try {
      if (form.id) {
        await api.put(`/gifts/admin/${form.id}`, payload);
        setNotice({ type: 'ok', text: 'تم تحديث الهدية وتأثيرها بنجاح ✓' });
      } else {
        await api.post('/gifts/admin', payload);
        setNotice({ type: 'ok', text: 'تمت إضافة الهدية إلى المتجر بنجاح ✓' });
      }
      setForm(emptyForm);
      qc.invalidateQueries({ queryKey: ['admin-gifts'] });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.response?.data?.message || 'تعذر حفظ الهدية' });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (g: any) => {
    setForm({
      id: g.id,
      nameAr: g.nameAr || '',
      category: (g.category || 'classic') as any,
      price: String(g.price ?? 10),
      iconUrl: g.iconUrl || '🎁',
      lottieUrl: g.lottieUrl || '',
      durationMs: String(g.durationMs ?? 2000),
      isConvertible: Boolean(g.isConvertible),
      convertRate: String(Math.round((g.convertRate ?? 0.7) * 100)),
      isActive: g.isActive !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">استوديو الهدايا والتأثيرات ({gifts.length})</h2>
          <p className="text-xs text-slate-400 mt-1">أضف هدايا جديدة، حدد أيقونة متحركة أو ارفع ملف Lottie JSON، واضبط التأثير البصري ومدة عرضه.</p>
        </div>
      </div>

      {/* Quick Guide */}
      <div className="bg-gradient-to-l from-amber-500/10 via-slate-900 to-indigo-500/10 border border-amber-500/20 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800">
          <div className="font-bold text-amber-400 mb-1">1. الأيقونة المتحركة</div>
          <p className="text-slate-300 leading-relaxed">اختر إيموجي جاهزاً (يتحول تلقائياً لحركة Lottie داخل الغرف) أو ارفع ملف <code className="text-amber-300">.json</code> من LottieFiles لحركة مخصصة.</p>
        </div>
        <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800">
          <div className="font-bold text-fuchsia-400 mb-1">2. التأثير البصري والمدة</div>
          <p className="text-slate-300 leading-relaxed">فئة <b>مميزة</b> و<b>ملكية</b> تُشغّل مسرح وسط الشاشة مع أشعة دوارة وجزيئات، بينما <b>عادية</b> تظهر كشريط كومبو سريع.</p>
        </div>
        <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800">
          <div className="font-bold text-emerald-400 mb-1">3. المعاينة والتحويل</div>
          <p className="text-slate-300 leading-relaxed">جرّب زر <b>معاينة التأثير</b> قبل الحفظ، وحدد نسبة تحويل العملات للمستلم (مثلاً 70%).</p>
        </div>
      </div>

      {/* Create / Edit Form */}
      <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-amber-400 flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            {form.id ? `تعديل الهدية: ${form.nameAr}` : 'إضافة هدية جديدة'}
          </h3>
          {form.id && (
            <button type="button" onClick={() => setForm(emptyForm)} className="text-xs text-slate-400 hover:text-white">
              إلغاء التعديل ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">اسم الهدية</label>
            <input required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} placeholder="مثال: تاج ملكي" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">السعر (عملة 🪙)</label>
            <input required type="number" min={1} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">نوع التأثير (الفئة)</label>
            <select
              value={form.category}
              onChange={(e) => {
                const cat = e.target.value as 'classic' | 'premium' | 'vip';
                const preset = EFFECT_PRESETS.find((p) => p.value === cat);
                setForm({ ...form, category: cat, durationMs: String(preset?.defaultMs || 2000) });
              }}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
            >
              {EFFECT_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">مدة التأثير (ملي ثانية)</label>
            <input type="number" min={800} max={15000} step={100} value={form.durationMs} onChange={(e) => setForm({ ...form, durationMs: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
          </div>
        </div>

        {/* Emoji + Lottie Upload */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300">الأيقونة (إيموجي متحرك)</label>
              <input value={form.iconUrl} onChange={(e) => setForm({ ...form, iconUrl: e.target.value })} className="w-16 text-center bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-base" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setForm({ ...form, iconUrl: em })}
                  className={`w-8 h-8 rounded-lg text-lg flex items-center justify-center transition ${
                    form.iconUrl === em ? 'bg-amber-500/25 border border-amber-400' : 'bg-slate-800 hover:bg-slate-700'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-300">حركة Lottie مخصصة (.json اختياري)</label>
              <label className="cursor-pointer px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'جاري الرفع...' : 'رفع ملف JSON'}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadLottie(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <input
              value={form.lottieUrl}
              onChange={(e) => setForm({ ...form, lottieUrl: e.target.value })}
              placeholder="أو الصق رابط ملف Lottie JSON مباشر"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
            />
          </div>
        </div>

        {/* Economics & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isConvertible} onChange={(e) => setForm({ ...form, isConvertible: e.target.checked })} />
              <span>تحويل للمستلم</span>
            </label>
            {form.isConvertible && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">نسبة التحويل %:</span>
                <input type="number" min={0} max={100} value={form.convertRate} onChange={(e) => setForm({ ...form, convertRate: e.target.value })} className="w-16 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs" />
              </div>
            )}
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              <span>مفعّلة في المتجر</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setPreviewGift({
                  nameAr: form.nameAr || 'معاينة الهدية',
                  category: form.category,
                  price: Number(form.price) || 10,
                  iconUrl: form.iconUrl || '🎁',
                  lottieUrl: form.lottieUrl || null,
                  durationMs: Number(form.durationMs) || 2000,
                })
              }
              className="px-4 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-sm font-bold flex items-center gap-1.5"
            >
              <Eye className="w-4 h-4" /> معاينة التأثير
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-sm flex items-center gap-1.5"
            >
              {form.id ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {saving ? 'جاري الحفظ...' : form.id ? 'حفظ التعديلات' : 'إضافة الهدية'}
            </button>
          </div>
        </div>

        {notice && (
          <div className={`p-3 rounded-xl text-xs font-bold border ${notice.type === 'ok' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
            {notice.text}
          </div>
        )}
      </form>

      {/* Gifts Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-slate-800/70 text-slate-300 text-xs">
            <tr>
              <th className="p-3.5">الهدية</th>
              <th className="p-3.5">الفئة والتأثير</th>
              <th className="p-3.5">المدة</th>
              <th className="p-3.5">السعر</th>
              <th className="p-3.5">التحويل</th>
              <th className="p-3.5">الحالة</th>
              <th className="p-3.5">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {gifts.length === 0 ? (
              <tr><td colSpan={7} className="p-6 text-center text-slate-500">لا توجد هدايا</td></tr>
            ) : (
              gifts.map((g: any) => {
                const preset = EFFECT_PRESETS.find((p) => p.value === g.category) || EFFECT_PRESETS[0];
                return (
                  <tr key={g.id} className={`hover:bg-slate-800/30 ${g.isActive === false ? 'opacity-50' : ''}`}>
                    <td className="p-3.5">
                      <div className="flex items-center gap-2.5">
                        <LottieThumb lottieUrl={g.lottieUrl} iconUrl={g.iconUrl} size={36} />
                        <div>
                          <div className="font-bold text-white">{g.nameAr}</div>
                          {g.lottieUrl && <span className="text-[10px] text-indigo-400">Lottie مخصص</span>}
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${preset.badge}`}>
                        {g.category === 'vip' ? 'ملكي (VIP)' : g.category === 'premium' ? 'مميز' : 'عادي'}
                      </span>
                    </td>
                    <td className="p-3.5 text-xs text-slate-300">{((g.durationMs || 2000) / 1000).toFixed(1)} ث</td>
                    <td className="p-3.5 text-amber-400 font-bold">{g.price} 🪙</td>
                    <td className="p-3.5 text-xs text-slate-300">
                      {g.isConvertible ? `${Math.round((g.convertRate ?? 0.7) * 100)}%` : 'غير قابل'}
                    </td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.put(`/gifts/admin/${g.id}`, { isActive: !g.isActive });
                          qc.invalidateQueries({ queryKey: ['admin-gifts'] });
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                          g.isActive !== false ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        {g.isActive !== false ? 'مفعلة' : 'موقفة'}
                      </button>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewGift({
                              nameAr: g.nameAr,
                              category: g.category || 'classic',
                              price: g.price,
                              iconUrl: g.iconUrl || '🎁',
                              lottieUrl: g.lottieUrl || null,
                              durationMs: g.durationMs || 2000,
                            })
                          }
                          title="معاينة التأثير"
                          className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(g)}
                          title="تعديل"
                          className="p-1.5 rounded-lg bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`حذف الهدية "${g.nameAr}"؟`)) return;
                            await api.delete(`/gifts/admin/${g.id}?permanent=true`);
                            qc.invalidateQueries({ queryKey: ['admin-gifts'] });
                          }}
                          title="حذف"
                          className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <GiftPreviewModal gift={previewGift} onClose={() => setPreviewGift(null)} />
    </div>
  );
}
