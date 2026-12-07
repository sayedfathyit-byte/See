import { useRef, useState } from 'react';
import { ArrowRight, Bold, ImagePlus, Italic, Moon, ShieldCheck, Sun, Trash2, Underline } from 'lucide-react';
import { applyAppearanceSettings, compressRoomBackground, loadAppearanceSettings, saveAppearanceSettings, type AppearanceSettings } from '../data/appearanceSettings';
import { loadComposerSettings, saveComposerSettings, type ComposerSettings } from '../data/composerSettings';

export interface UserChatSettings {
  pmPrivacy: 'NONE' | 'MEMBERS_AND_MODS' | 'EVERYONE';
  muteSoundAlerts: boolean;
  muteSoundWhileTalking: boolean;
  muteMentionAlerts: boolean;
  mutePmAlerts: boolean;
  entryExitAlerts: boolean;
  language: 'ar' | 'en';
  giftEffectsEnabled: boolean;
  showOnlineRoomToFriends: boolean;
}

export const DEFAULT_USER_SETTINGS: UserChatSettings = {
  pmPrivacy: 'EVERYONE',
  muteSoundAlerts: false,
  muteSoundWhileTalking: false,
  muteMentionAlerts: false,
  mutePmAlerts: false,
  entryExitAlerts: true,
  language: 'ar',
  giftEffectsEnabled: true,
  showOnlineRoomToFriends: true,
};

const STORAGE_KEY = 'seechat:userSettings';

export function loadUserSettings(): UserChatSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_USER_SETTINGS;
    const saved = JSON.parse(raw);
    return Object.fromEntries(
      Object.entries(DEFAULT_USER_SETTINGS).map(([key, fallback]) => [key, saved?.[key] ?? fallback]),
    ) as UserChatSettings;
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

export function UserSettingsModal({
  initial,
  onSave,
  onClose,
  initialComposerSettings,
  onSaveComposerSettings,
}: {
  initial: UserChatSettings;
  onSave: (next: UserChatSettings) => void;
  onClose: () => void;
  initialComposerSettings?: ComposerSettings;
  onSaveComposerSettings?: (next: ComposerSettings) => void;
}) {
  const [form, setForm] = useState<UserChatSettings>(initial);
  const [appearance, setAppearance] = useState<AppearanceSettings>(loadAppearanceSettings);
  const [composerSettings, setComposerSettings] = useState<ComposerSettings>(initialComposerSettings || loadComposerSettings);
  const [appearanceError, setAppearanceError] = useState('');
  const backgroundInputRef = useRef<HTMLInputElement | null>(null);

  const updateAppearance = (patch: Partial<AppearanceSettings>) => {
    setAppearance((previous) => {
      const next = { ...previous, ...patch };
      applyAppearanceSettings(next);
      return next;
    });
  };

  const closeWithoutSaving = () => {
    applyAppearanceSettings(loadAppearanceSettings());
    onClose();
  };

  const selectRoomBackground = async (file?: File) => {
    if (!file) return;
    setAppearanceError('');
    try {
      updateAppearance({ roomBackground: await compressRoomBackground(file) });
    } catch (error) {
      setAppearanceError(error instanceof Error ? error.message : 'تعذر تجهيز الصورة');
    }
  };

  const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
    <div className="flex items-center justify-between py-2.5 px-3 border-b border-slate-700/60 last:border-b-0">
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${checked ? 'bg-[#5c85b8]' : 'bg-slate-600'}`}
      >
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'left-5' : 'left-0.5'}`} />
      </button>
      <span className="text-xs text-slate-800 dark:text-slate-200 text-right flex-1 pr-3">{label}</span>
    </div>
  );

  const RadioRow = ({ selected, onSelect, label }: { selected: boolean; onSelect: () => void; label: string }) => (
    <button
      type="button"
      onClick={onSelect}
      className="w-full flex items-center justify-between py-2.5 px-3 border-b border-slate-700/60 last:border-b-0 hover:bg-white/5"
    >
      <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${selected ? 'border-[#6da0db]' : 'border-slate-500'}`}>
        {selected && <span className="w-2.5 h-2.5 rounded-full bg-[#6da0db]" />}
      </span>
      <span className="text-xs text-slate-800 dark:text-slate-200 text-right flex-1 pr-3">{label}</span>
    </button>
  );

  return (
    <div className="dark fixed inset-0 z-[75] bg-black/70 flex items-center justify-center p-3" onClick={closeWithoutSaving}>
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92dvh] flex flex-col bg-white text-slate-900 dark:bg-[#111315] dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
      >
        <div className="min-h-14 bg-[#1e334b] px-4 py-2 flex items-center justify-between shrink-0 text-white">
          <button type="button" onClick={closeWithoutSaving} aria-label="إغلاق الإعدادات" className="p-2 rounded-lg hover:bg-white/15">
            <ArrowRight className="w-5 h-5" />
          </button>
          <div className="text-center"><span className="block font-extrabold text-sm">الإعدادات</span><span className="text-[10px] opacity-80">خصص تجربة SEEChat</span></div>
          <span className="w-6" />
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          <div>
            <h3 className="text-right text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5 px-1">المظهر والخلفية</h3>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1b1d1f] p-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" aria-pressed={appearance.theme === 'light'} onClick={() => updateAppearance({ theme: 'light' })} className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-bold ${appearance.theme === 'light' ? 'border-[#2596be] bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-100' : 'border-slate-200 dark:border-slate-700'}`}><Sun className="h-4 w-4" />الوضع النهاري</button>
                <button type="button" aria-pressed={appearance.theme === 'dark'} onClick={() => updateAppearance({ theme: 'dark' })} className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-bold ${appearance.theme === 'dark' ? 'border-[#2596be] bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-100' : 'border-slate-200 dark:border-slate-700'}`}><Moon className="h-4 w-4" />الوضع الليلي</button>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-3">
                  <div><p className="text-xs font-bold">خلفية أرضية الغرفة</p><p className="mt-1 text-[10px] leading-4 text-slate-500 dark:text-slate-400">تظهر عندك فقط وتُحفظ على هذا الجهاز، ولا تُرسل للغرفة أو للأعضاء.</p></div>
                  <input ref={backgroundInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => { void selectRoomBackground(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                  <button type="button" onClick={() => backgroundInputRef.current?.click()} className="shrink-0 rounded-lg bg-[#2596be] p-2 text-white" aria-label="اختيار صورة خلفية"><ImagePlus className="h-4 w-4" /></button>
                </div>
                {appearance.roomBackground && <div className="mt-3 flex items-center gap-2"><img src={appearance.roomBackground} alt="معاينة خلفية الغرفة" className="h-14 flex-1 rounded-lg border border-slate-200 object-cover dark:border-slate-700" /><button type="button" onClick={() => updateAppearance({ roomBackground: '' })} className="rounded-lg border border-rose-200 p-2 text-rose-600 dark:border-rose-900" aria-label="حذف الخلفية"><Trash2 className="h-4 w-4" /></button></div>}
                {appearanceError && <p className="mt-2 text-[11px] text-rose-600">{appearanceError}</p>}
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-right text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5 px-1">تنسيق الرسائل</h3>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#1b1d1f] space-y-3">
              <div className="flex items-center gap-2">
                <select aria-label="حجم الخط" value={composerSettings.fontSize} onChange={(e) => setComposerSettings((p) => ({ ...p, fontSize: Number(e.target.value) }))} className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900">
                  {[12, 14, 16, 18, 20, 22].map((size) => <option key={size} value={size}>{size}px</option>)}
                </select>
                <label className="flex items-center gap-1 text-[11px] font-bold">اللون<input aria-label="لون الخط" type="color" value={composerSettings.textColor} onChange={(e) => setComposerSettings((p) => ({ ...p, textColor: e.target.value }))} className="h-9 w-10 cursor-pointer rounded border-0 bg-transparent" /></label>
                <button type="button" aria-label="عريض" aria-pressed={composerSettings.isBold} onClick={() => setComposerSettings((p) => ({ ...p, isBold: !p.isBold }))} className={`rounded-lg p-2 ${composerSettings.isBold ? 'bg-[#2596be] text-white' : 'bg-white dark:bg-slate-900'}`}><Bold className="h-4 w-4" /></button>
                <button type="button" aria-label="مائل" aria-pressed={composerSettings.isItalic} onClick={() => setComposerSettings((p) => ({ ...p, isItalic: !p.isItalic }))} className={`rounded-lg p-2 ${composerSettings.isItalic ? 'bg-[#2596be] text-white' : 'bg-white dark:bg-slate-900'}`}><Italic className="h-4 w-4" /></button>
                <button type="button" aria-label="تحته خط" aria-pressed={composerSettings.isUnderline} onClick={() => setComposerSettings((p) => ({ ...p, isUnderline: !p.isUnderline }))} className={`rounded-lg p-2 ${composerSettings.isUnderline ? 'bg-[#2596be] text-white' : 'bg-white dark:bg-slate-900'}`}><Underline className="h-4 w-4" /></button>
              </div>
              <div aria-label="معاينة الخط" style={{ color: composerSettings.textColor, fontSize: composerSettings.fontSize, fontWeight: composerSettings.isBold ? 700 : 400, fontStyle: composerSettings.isItalic ? 'italic' : 'normal', textDecoration: composerSettings.isUnderline ? 'underline' : 'none' }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">رسالة تجريبية لمعاينة الخط</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#1b1d1f]">
            <button type="button" onClick={() => { closeWithoutSaving(); window.dispatchEvent(new Event('seechat:open-permissions')); }} className="flex w-full items-center gap-2 text-right text-xs font-bold text-slate-800 dark:text-slate-100">
              <ShieldCheck className="h-4 w-4 text-[#2596be]" /> إدارة صلاحيات الإشعارات والميكروفون والخلفية
            </button>
            <p className="mt-1 pr-6 text-[10px] leading-4 text-slate-500 dark:text-slate-400">تغيير هذه الصلاحيات يتم من Android ويمكن تعديله من إعدادات الهاتف.</p>
          </div>

          <div>
            <h3 className="text-right text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5 px-1">الرسائل الخاصة</h3>
            <div className="bg-slate-50 dark:bg-[#1b1d1f] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <RadioRow selected={form.pmPrivacy === 'NONE'} onSelect={() => setForm({ ...form, pmPrivacy: 'NONE' })} label="رفض جميع الرسائل الخاصة" />
              <RadioRow selected={form.pmPrivacy === 'MEMBERS_AND_MODS'} onSelect={() => setForm({ ...form, pmPrivacy: 'MEMBERS_AND_MODS' })} label="قبول فقط من الأعضاء والمشرفين" />
              <RadioRow selected={form.pmPrivacy === 'EVERYONE'} onSelect={() => setForm({ ...form, pmPrivacy: 'EVERYONE' })} label="قبول الرسائل الخاصة من الجميع" />
            </div>
          </div>

          <div>
            <h3 className="text-right text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5 px-1">الاشعارات</h3>
            <div className="bg-slate-50 dark:bg-[#1b1d1f] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <Toggle checked={form.muteSoundAlerts} onChange={(v) => setForm({ ...form, muteSoundAlerts: v })} label="إلغاء التنبيهات الصوتية" />
              <Toggle checked={form.muteSoundWhileTalking} onChange={(v) => setForm({ ...form, muteSoundWhileTalking: v })} label="إلغاء التنبيهات الصوتية أثناء التحدث" />
              <Toggle checked={form.muteMentionAlerts} onChange={(v) => setForm({ ...form, muteMentionAlerts: v })} label="إلغاء تنبيهات تذكير الاسم" />
              <Toggle checked={form.mutePmAlerts} onChange={(v) => setForm({ ...form, mutePmAlerts: v })} label="إلغاء تنبيهات الرسائل الخاصة" />
              <Toggle checked={form.entryExitAlerts} onChange={(v) => setForm({ ...form, entryExitAlerts: v })} label="تنبيهات الدخول والخروج" />
              <Toggle checked={form.giftEffectsEnabled} onChange={(v) => setForm({ ...form, giftEffectsEnabled: v })} label="تفعيل تأثيرات وصوت الهدايا" />
              <Toggle checked={form.showOnlineRoomToFriends} onChange={(v) => setForm({ ...form, showOnlineRoomToFriends: v })} label="إظهار غرفتي الحالية لأصدقائي" />
            </div>
          </div>

          <div>
            <h3 className="text-right text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5 px-1">اللغة</h3>
            <div className="bg-slate-50 dark:bg-[#1b1d1f] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <RadioRow selected={form.language === 'en'} onSelect={() => setForm({ ...form, language: 'en' })} label="English" />
              <RadioRow selected={form.language === 'ar'} onSelect={() => setForm({ ...form, language: 'ar' })} label="العربية" />
            </div>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-[#1e334b] border-t border-slate-200 dark:border-transparent px-4 py-2.5 flex items-center justify-end gap-2 shrink-0">
          <button type="button" onClick={closeWithoutSaving} className="px-6 py-2 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-[#314e73] text-slate-700 dark:text-slate-200 text-xs font-bold">
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => {
              if (!saveAppearanceSettings(appearance)) {
                setAppearanceError('مساحة حفظ الإعدادات غير كافية؛ احذف الخلفية الحالية أو اختر صورة أصغر.');
                return;
              }
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
              } catch {}
              saveComposerSettings(composerSettings);
              onSave(form);
              onSaveComposerSettings?.(composerSettings);
              onClose();
            }}
            className="px-7 py-2 rounded-lg bg-[#2596be] hover:bg-sky-700 text-white text-xs font-extrabold shadow-sm"
          >
            حفظ
          </button>
        </div>
      </div>
    </div>
  );
}
