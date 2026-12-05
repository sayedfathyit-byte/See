import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

export interface UserChatSettings {
  pmPrivacy: 'NONE' | 'MEMBERS_AND_MODS' | 'EVERYONE';
  phoneModeDuringCall: boolean;
  dropMicOnPhoneCall: boolean;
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
  phoneModeDuringCall: false,
  dropMicOnPhoneCall: false,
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
    return raw ? { ...DEFAULT_USER_SETTINGS, ...JSON.parse(raw) } : DEFAULT_USER_SETTINGS;
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

export function UserSettingsModal({
  initial,
  onSave,
  onClose,
}: {
  initial: UserChatSettings;
  onSave: (next: UserChatSettings) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<UserChatSettings>(initial);

  const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
    <div className="flex items-center justify-between py-2.5 px-3 border-b border-slate-700/60 last:border-b-0">
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${checked ? 'bg-[#5c85b8]' : 'bg-slate-600'}`}
      >
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'left-5' : 'left-0.5'}`} />
      </button>
      <span className="text-xs text-slate-200 text-right flex-1 pr-3">{label}</span>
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
      <span className="text-xs text-slate-200 text-right flex-1 pr-3">{label}</span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-[75] bg-black/70 flex items-center justify-center p-3" onClick={onClose}>
      <div
        dir="ltr"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] flex flex-col bg-[#111315] text-slate-100 rounded-xl border border-slate-700 shadow-2xl overflow-hidden"
      >
        <div className="h-12 bg-[#1c324e] px-4 flex items-center justify-between shrink-0">
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10">
            <ArrowRight className="w-5 h-5 text-white rotate-180" />
          </button>
          <span className="font-bold text-sm text-white">الإعدادات</span>
          <span className="w-6" />
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <div>
            <h3 className="text-right text-xs font-bold text-slate-300 mb-1.5 px-1">الرسائل الخاصة</h3>
            <div className="bg-[#1b1d1f] rounded-xl border border-slate-800 overflow-hidden">
              <RadioRow selected={form.pmPrivacy === 'NONE'} onSelect={() => setForm({ ...form, pmPrivacy: 'NONE' })} label="رفض جميع الرسائل الخاصة" />
              <RadioRow selected={form.pmPrivacy === 'MEMBERS_AND_MODS'} onSelect={() => setForm({ ...form, pmPrivacy: 'MEMBERS_AND_MODS' })} label="قبول فقط من الأعضاء والمشرفين" />
              <RadioRow selected={form.pmPrivacy === 'EVERYONE'} onSelect={() => setForm({ ...form, pmPrivacy: 'EVERYONE' })} label="قبول الرسائل الخاصة من الجميع" />
            </div>
          </div>

          <div>
            <h3 className="text-right text-xs font-bold text-slate-300 mb-1.5 px-1">عام</h3>
            <div className="bg-[#1b1d1f] rounded-xl border border-slate-800 overflow-hidden">
              <Toggle checked={form.phoneModeDuringCall} onChange={(v) => setForm({ ...form, phoneModeDuringCall: v })} label="تحويل الحالة لهاتف أثناء المكالمات الهاتفية" />
              <Toggle checked={form.dropMicOnPhoneCall} onChange={(v) => setForm({ ...form, dropMicOnPhoneCall: v })} label="عند وجود مكالمة هاتفية اسحب مني المايك" />
            </div>
          </div>

          <div>
            <h3 className="text-right text-xs font-bold text-slate-300 mb-1.5 px-1">الاشعارات</h3>
            <div className="bg-[#1b1d1f] rounded-xl border border-slate-800 overflow-hidden">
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
            <h3 className="text-right text-xs font-bold text-slate-300 mb-1.5 px-1">اللغة</h3>
            <div className="bg-[#1b1d1f] rounded-xl border border-slate-800 overflow-hidden">
              <RadioRow selected={form.language === 'en'} onSelect={() => setForm({ ...form, language: 'en' })} label="English" />
              <RadioRow selected={form.language === 'ar'} onSelect={() => setForm({ ...form, language: 'ar' })} label="العربية" />
            </div>
          </div>
        </div>

        <div className="bg-[#1c324e] px-4 py-2.5 flex items-center justify-end gap-2 shrink-0">
          <button type="button" onClick={onClose} className="px-6 py-1.5 rounded bg-[#263f5f] hover:bg-[#314e73] text-slate-200 text-xs font-bold">
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
              } catch {}
              onSave(form);
              onClose();
            }}
            className="px-7 py-1.5 rounded bg-[#263f5f] hover:bg-[#314e73] text-white text-xs font-bold border border-[#4a74a8]"
          >
            حفظ
          </button>
        </div>
      </div>
    </div>
  );
}
