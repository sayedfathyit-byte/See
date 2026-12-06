import { useState, useEffect } from 'react';
import { api } from '../api/client';
import { PERMISSION_OPTIONS, DEFAULT_RANK_PERMISSIONS } from '../data/permissions';
import { RoomReportsTab } from './room/RoomReportsTab';

interface RoomManagementModalProps {
  roomId: string;
  roomTitle: string;
  onClose: () => void;
  onSettingsUpdated?: () => void;
  onAmbientUpdated?: (ambient: { ambientAudioUrl?: string; ambientAudioTitle?: string; isAmbientPlaying?: boolean }) => void;
}

export function RoomManagementModal({ roomId, roomTitle, onClose, onSettingsUpdated, onAmbientUpdated }: RoomManagementModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'settings' | 'accounts' | 'banned' | 'audit' | 'reports'>('overview');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [removeRoomPassword, setRemoveRoomPassword] = useState(false);

  const [overview, setOverview] = useState<any>(null);
  const [settings, setSettings] = useState({
    title: '',
    topic: '',
    welcomeMessage: '',
    isLocked: false,
    lockReason: '',
    roomPassword: '',
    bannedWords: '',
    disableLinks: false,
    disableAvatars: false,
    allowPictures: true,
    smileysEnabled: true,
    whoCanSpeak: 'EVERYONE',
    whoCanSendPm: 'EVERYONE',
    titleColor: '#8080c0',
    backColor: '#9f9fd0',
    borderColor: '#3c3c77',
    textColor: '#181830',
    roomStyle: 1,
    maxConcurrentMics: 4,
    micTimeLimitSeconds: 180,
    micQueueAutoAdvance: true,
    allowPushToTalk: true,
    ambientAudioUrl: '',
    ambientAudioTitle: '',
    isAmbientPlaying: false,
  });

  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountIdentity, setAccountIdentity] = useState<{ username: string; kind: 'profile' | 'guest' | 'new' } | null>(null);
  const [newAccount, setNewAccount] = useState({ username: '', password: '', rank: 'MEMBER', isMachineLocked: false, isMasterGirl: false, permissions: [] as string[] });
  const [editingPermsAcc, setEditingPermsAcc] = useState<any | null>(null);
  const [bans, setBans] = useState<any[]>([]);
  const [newBan, setNewBan] = useState({ username: '', reason: 'مخالفة قوانين الغرفة', durationMinutes: 1440 });
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditBanTarget, setAuditBanTarget] = useState<{ userId: string; name: string; ip?: string; deviceId?: string } | null>(null);
  const [reports, setReports] = useState<any[]>([]);

  const showNotice = (text: string, type: 'success' | 'error' = 'success') => {
    setNotice({ text, type });
    setTimeout(() => setNotice(null), 4000);
  };

  const lookupAccountIdentity = async (username: string) => {
    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setAccountIdentity(null);
      return;
    }
    try {
      const { data } = await api.post(`/rooms/${roomId}/management/accounts/lookup`, { username: cleanUsername });
      if (newAccount.username.trim() !== cleanUsername) return;
      setAccountIdentity(data);
      if (data.kind === 'profile') setNewAccount((prev) => ({ ...prev, password: '' }));
    } catch {
      setAccountIdentity(null);
    }
  };

  const accountIdentityMatches = accountIdentity?.username === newAccount.username.trim();
  const matchingRoomAccount = accounts.find((a: any) => a.username === newAccount.username.trim());
  const accountAlreadyInRoom = Boolean(matchingRoomAccount);
  const newProfileTarget = accountIdentityMatches && accountIdentity?.kind === 'new';
  const existingProfileTarget =
    (accountIdentityMatches && accountIdentity?.kind === 'profile') || matchingRoomAccount?.usesProfilePassword === true;
  const accountPasswordLocked = Boolean(existingProfileTarget || accountAlreadyInRoom || newProfileTarget);

  const loadTabData = async (tab: string) => {
    setLoading(true);
    try {
      if (tab === 'overview') {
        const { data } = await api.get(`/rooms/${roomId}/management/overview`);
        setOverview(data);
      } else if (tab === 'settings') {
        const { data } = await api.get(`/rooms/${roomId}/management/settings`);
        setSettings({ ...settings, ...data, roomPassword: '' });
        setRemoveRoomPassword(false);
      } else if (tab === 'accounts') {
        const { data } = await api.get(`/rooms/${roomId}/management/accounts`);
        setAccounts(data);
      } else if (tab === 'banned') {
        const { data } = await api.get(`/rooms/${roomId}/management/bans`);
        setBans(data);
      } else if (tab === 'audit') {
        const { data } = await api.get(`/rooms/${roomId}/management/audit-logs`);
        setAuditLogs(data);
      } else if (tab === 'reports') {
        const { data } = await api.get(`/rooms/${roomId}/management/reports`);
        setReports(data);
      }
    } catch (err: any) {
      showNotice(err.response?.data?.message || 'تعذر تحميل البيانات', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTabData(activeTab);
  }, [activeTab]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: any = { ...settings };
      if (removeRoomPassword) payload.roomPassword = '';
      else if (!payload.roomPassword) delete payload.roomPassword;
      const { data } = await api.put(`/rooms/${roomId}/management/settings`, payload);
      showNotice(data.message || 'تم حفظ الإعدادات');
      setRemoveRoomPassword(false);
      onSettingsUpdated?.();
    } catch (err: any) {
      showNotice(err.response?.data?.message || 'حدث خطأ أثناء الحفظ', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccount.username.trim()) {
      showNotice('اسم المستخدم مطلوب', 'error');
      return;
    }
    if (newAccount.password && newAccount.password.length > 0 && newAccount.password.length < 4) {
      showNotice('كلمة المرور (4+ أحرف)', 'error');
      return;
    }
    setLoading(true);
    try {
      const identity = accountIdentityMatches
        ? accountIdentity
        : (await api.post(`/rooms/${roomId}/management/accounts/lookup`, { username: newAccount.username.trim() })).data;
      setAccountIdentity(identity);
      if (identity?.kind === 'new') {
        showNotice('الملف غير موجود؛ إنشاء الملفات متاح من لوحة الإدارة فقط', 'error');
        return;
      }
      const payload = {
        ...newAccount,
        password: identity?.kind === 'profile' ? '' : newAccount.password,
      };
      const { data } = await api.post(`/rooms/${roomId}/management/accounts`, payload);
      showNotice(data.message || 'تمت الإضافة');
      setNewAccount({ username: '', password: '', rank: 'MEMBER', isMachineLocked: false, isMasterGirl: false, permissions: [] });
      setAccountIdentity(null);
      loadTabData('accounts');
    } catch (err: any) {
      showNotice(err.response?.data?.message || 'حدث خطأ', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="h-11 bg-[#2596be] text-white px-4 flex items-center justify-between shrink-0">
          <span className="font-bold text-sm">لوحة إدارة الغرفة — {roomTitle}</span>
          <button type="button" onClick={onClose} className="font-bold px-2 hover:bg-white/20 rounded">✕</button>
        </div>

        <div className="flex flex-1 min-h-0">
          <aside className="w-40 bg-slate-100 dark:bg-slate-800/80 border-l border-slate-200 dark:border-slate-700 p-2 space-y-1 text-xs shrink-0">
            {[
              { id: 'overview', label: 'عام' },
              { id: 'settings', label: 'الإعدادات' },
              { id: 'accounts', label: 'الحسابات' },
              { id: 'banned', label: 'المحظورون' },
              { id: 'audit', label: 'سجل الدخول/الخروج' },
              { id: 'reports', label: 'التقارير' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`w-full text-right px-3 py-2 rounded font-bold transition ${
                  activeTab === t.id ? 'bg-[#2596be] text-white' : 'hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </aside>

          <div className="flex-1 overflow-y-auto p-4 text-xs space-y-4">
            {notice && (
              <div className={`p-2.5 rounded font-bold ${notice.type === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                {notice.text}
              </div>
            )}

            {activeTab === 'overview' && overview && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded border bg-slate-50 dark:bg-slate-800"><div className="text-slate-500">المتواجدون</div><div className="text-xl font-bold">{overview.stats.onlineCount}</div></div>
                <div className="p-3 rounded border bg-slate-50 dark:bg-slate-800"><div className="text-slate-500">الحسابات</div><div className="text-xl font-bold">{overview.stats.accountsCount}</div></div>
                <div className="p-3 rounded border bg-slate-50 dark:bg-slate-800"><div className="text-slate-500">المحظورون</div><div className="text-xl font-bold">{overview.stats.bansCount}</div></div>
                <div className="p-3 rounded border bg-slate-50 dark:bg-slate-800"><div className="text-slate-500">مالك الغرفة</div><div className="text-sm font-bold">{overview.room.owner?.displayName || '—'}</div></div>
              </div>
            )}

            {activeTab === 'settings' && (
              <form onSubmit={handleSaveSettings} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="block font-bold mb-1">اسم الغرفة</label><input value={settings.title} onChange={(e) => setSettings({ ...settings, title: e.target.value })} className="w-full h-8 px-2 rounded border bg-transparent" /></div>
                  <div><label className="block font-bold mb-1">الموضوع</label><input value={settings.topic} onChange={(e) => setSettings({ ...settings, topic: e.target.value })} className="w-full h-8 px-2 rounded border bg-transparent" /></div>
                </div>
                <div><label className="block font-bold mb-1">رسالة الترحيب</label><textarea rows={2} value={settings.welcomeMessage} onChange={(e) => setSettings({ ...settings, welcomeMessage: e.target.value })} className="w-full p-2 rounded border bg-transparent" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="block font-bold mb-1">من يتحدث</label><select value={settings.whoCanSpeak} onChange={(e) => setSettings({ ...settings, whoCanSpeak: e.target.value })} className="w-full h-8 px-2 rounded border bg-slate-50 dark:bg-slate-800"><option value="EVERYONE">الجميع</option><option value="MEMBERS_ONLY">المسجلون فقط</option><option value="ADMINS_ONLY">المشرفون فقط</option></select></div>
                  <div><label className="block font-bold mb-1">الرسائل الخاصة</label><select value={settings.whoCanSendPm} onChange={(e) => setSettings({ ...settings, whoCanSendPm: e.target.value })} className="w-full h-8 px-2 rounded border bg-slate-50 dark:bg-slate-800"><option value="EVERYONE">الجميع</option><option value="MEMBERS_ONLY">المسجلون فقط</option><option value="ADMINS_ONLY">المشرفون فقط</option></select></div>
                </div>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.isLocked} onChange={(e) => setSettings({ ...settings, isLocked: e.target.checked })} /><span>قفل الغرفة</span></label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.disableLinks} onChange={(e) => setSettings({ ...settings, disableLinks: e.target.checked })} /><span>منع الروابط</span></label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.allowPictures} onChange={(e) => setSettings({ ...settings, allowPictures: e.target.checked })} /><span>السماح بالصور</span></label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.smileysEnabled} onChange={(e) => setSettings({ ...settings, smileysEnabled: e.target.checked })} /><span>تفعيل الإيموشنات</span></label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">كلمة مرور الغرفة (اتركها فارغة بدون تغيير)</label>
                    <input type="password" value={settings.roomPassword} disabled={removeRoomPassword} onChange={(e) => setSettings({ ...settings, roomPassword: e.target.value })} className="w-full h-8 px-2 rounded border bg-transparent disabled:opacity-50" />
                    <label className="mt-1.5 flex items-center gap-1.5"><input type="checkbox" checked={removeRoomPassword} onChange={(e) => setRemoveRoomPassword(e.target.checked)} /><span>إزالة كلمة مرور الغرفة</span></label>
                  </div>
                  <div><label className="block font-bold mb-1">الكلمات المحظورة</label><input value={settings.bannedWords} onChange={(e) => setSettings({ ...settings, bannedWords: e.target.value })} placeholder="كلمة1, كلمة2" className="w-full h-8 px-2 rounded border bg-transparent" /></div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2.5 bg-slate-50/50 dark:bg-slate-800/30">
                  <div className="font-bold text-[#2596be]">🎙️ إعدادات المايك والصوت الاحترافي</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">أقصى عدد للمايكات معاً</label>
                      <input type="number" min={1} max={12} value={settings.maxConcurrentMics} onChange={(e) => setSettings({ ...settings, maxConcurrentMics: Math.max(1, Number(e.target.value) || 4) })} className="w-full h-8 px-2 rounded border bg-transparent" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">مدة المايك بالثواني (0 = مفتوح)</label>
                      <input type="number" min={0} max={3600} step={30} value={settings.micTimeLimitSeconds} onChange={(e) => setSettings({ ...settings, micTimeLimitSeconds: Math.max(0, Number(e.target.value) || 0) })} className="w-full h-8 px-2 rounded border bg-transparent" />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.micQueueAutoAdvance} onChange={(e) => setSettings({ ...settings, micQueueAutoAdvance: e.target.checked })} /><span>تقديم تلقائي لطابور رفع اليد</span></label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.allowPushToTalk} onChange={(e) => setSettings({ ...settings, allowPushToTalk: e.target.checked })} /><span>السماح بوضع اضغط للتحدث (PTT)</span></label>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">📻 راديو / صوت خلفية الغرفة</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input value={settings.ambientAudioTitle} onChange={(e) => setSettings({ ...settings, ambientAudioTitle: e.target.value })} placeholder="عنوان المحطة / المقطع" className="h-8 px-2 rounded border bg-transparent" />
                      <input value={settings.ambientAudioUrl} onChange={(e) => setSettings({ ...settings, ambientAudioUrl: e.target.value })} placeholder="رابط البث المباشر أو MP3 (https://...)" dir="ltr" className="h-8 px-2 rounded border bg-transparent" />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.isAmbientPlaying} onChange={(e) => setSettings({ ...settings, isAmbientPlaying: e.target.checked })} /><span>تشغيل البث لجميع أعضاء الغرفة</span></label>
                      <button
                        type="button"
                        onClick={() => onAmbientUpdated?.({ ambientAudioUrl: settings.ambientAudioUrl, ambientAudioTitle: settings.ambientAudioTitle, isAmbientPlaying: settings.isAmbientPlaying })}
                        className="px-3 py-1 rounded bg-emerald-600 text-white font-bold text-[11px]"
                      >
                        مزامنة الراديو الآن
                      </button>
                    </div>
                  </div>
                </div>
                <button type="submit" disabled={loading} className="px-6 h-8 bg-[#2596be] text-white rounded font-bold">حفظ الإعدادات</button>
              </form>
            )}

            {activeTab === 'accounts' && (
              <div className="space-y-4">
                <p className="text-slate-500">يمكنك منح الرتب وإدارة الحسابات الأقل من رتبتك. الملفات تُنشأ من لوحة الإدارة فقط؛ الملف المسجل يستخدم كلمة مرور ملفه، والزائر يحتاج كلمة مرور غرفة عند منحه رتبة.</p>
                <form onSubmit={handleAddAccount} className="p-3 rounded border space-y-2">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="اسم المستخدم"
                      value={newAccount.username}
                      onBlur={(e) => lookupAccountIdentity(e.target.value)}
                      onChange={(e) => {
                        setAccountIdentity(null);
                        setNewAccount({ ...newAccount, username: e.target.value, password: '' });
                      }}
                      className="h-8 px-2 rounded border bg-transparent"
                    />
                    <input
                      type="password"
                      placeholder={
                        newProfileTarget
                          ? 'الملفات تُنشأ من لوحة الإدارة'
                          : existingProfileTarget
                          ? 'مقفولة: كلمة مرور الملف'
                          : accountAlreadyInRoom
                            ? 'مقفولة: كلمة مرور الزائر المسجلة'
                            : 'كلمة المرور (4+)'
                      }
                      disabled={accountPasswordLocked}
                      value={newAccount.password}
                      onChange={(e) => setNewAccount({ ...newAccount, password: e.target.value })}
                      className="h-8 px-2 rounded border bg-transparent disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <select
                      value={newAccount.rank}
                      onChange={(e) => setNewAccount({ ...newAccount, rank: e.target.value, permissions: DEFAULT_RANK_PERMISSIONS[e.target.value] || [] })}
                      className="h-8 px-2 rounded border bg-slate-50 dark:bg-slate-800 font-bold"
                    >
                      <option value="MASTER_ROOT">ماستر</option>
                      <option value="SUPER_ADMIN">سوبر أدمن</option>
                      <option value="ADMIN">أدمن</option>
                      <option value="MEMBER">ممبر</option>
                    </select>
                    <button type="submit" disabled={loading || newProfileTarget} className="h-8 bg-[#2596be] text-white rounded font-bold disabled:opacity-50">+ إضافة</button>
                  </div>
                  {newProfileTarget && (
                    <p className="text-xs font-bold text-rose-600">الملف غير موجود. أنشئ الملفات من لوحة الإدارة، ثم ارجع لمنحها رتبة الغرفة.</p>
                  )}
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={newAccount.isMachineLocked} onChange={(e) => setNewAccount({ ...newAccount, isMachineLocked: e.target.checked })} className="accent-amber-500" />
                      <span className="font-bold text-amber-600">🔒 قفل على الجهاز والـ IP</span>
                    </label>
                    {newAccount.rank === 'MASTER_ROOT' && (
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={newAccount.isMasterGirl} onChange={(e) => setNewAccount({ ...newAccount, isMasterGirl: e.target.checked })} className="accent-pink-500" />
                        <span className="text-pink-600 font-bold">ماستر بنت 🌸</span>
                      </label>
                    )}
                    <button type="button" onClick={() => setNewAccount({ ...newAccount, permissions: [] })} className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 font-bold">لون شرف فقط (بدون صلاحيات)</button>
                    <button type="button" onClick={() => setNewAccount({ ...newAccount, permissions: DEFAULT_RANK_PERMISSIONS[newAccount.rank] || [] })} className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-bold">صلاحيات الرتبة الافتراضية</button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 border-t">
                    {PERMISSION_OPTIONS.map((p) => (
                      <label key={p.key} className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newAccount.permissions.includes(p.key)}
                          onChange={(e) =>
                            setNewAccount((prev) => ({
                              ...prev,
                              permissions: e.target.checked ? [...prev.permissions, p.key] : prev.permissions.filter((x) => x !== p.key),
                            }))
                          }
                        />
                        <span>{p.label}</span>
                      </label>
                    ))}
                  </div>
                </form>

                <table className="w-full text-right border rounded overflow-hidden">
                  <thead className="bg-slate-100 dark:bg-slate-800 font-bold"><tr><th className="p-2">الاسم</th><th className="p-2">الرتبة</th><th className="p-2 text-center">إجراء</th></tr></thead>
                  <tbody className="divide-y">
                    {accounts.map((acc) => (
                      <tr key={acc.id}>
                        <td className="p-2 font-bold">{acc.username} {acc.isMasterGirl ? '🌸' : ''}</td>
                        <td className="p-2">
                          {acc.canEdit ? (
                            <select
                              defaultValue={acc.rank}
                              onChange={async (e) => {
                                await api.put(`/rooms/${roomId}/management/accounts/${acc.id}/rank`, { rank: e.target.value });
                                loadTabData('accounts');
                              }}
                              className="h-7 px-1 rounded border bg-transparent font-bold"
                            >
                              <option value="MASTER_ROOT">ماستر</option>
                              <option value="SUPER_ADMIN">سوبر أدمن</option>
                              <option value="ADMIN">أدمن</option>
                              <option value="MEMBER">ممبر</option>
                            </select>
                          ) : (
                            <span className="font-bold text-amber-600">{acc.rank}</span>
                          )}
                        </td>
                        <td className="p-2 text-center space-x-1 space-x-reverse">
                          {acc.canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditingPermsAcc({ ...acc, permissions: Array.isArray(acc.permissions) ? acc.permissions : [] })}
                                className="px-2 py-1 rounded bg-indigo-500/10 text-indigo-600 font-bold"
                                title="تحديد الصلاحيات"
                              >
                                صلاحيات ({acc.permissions?.length ?? 0})
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.put(`/rooms/${roomId}/management/accounts/${acc.id}/machine-lock`, { isMachineLocked: !acc.isMachineLocked });
                                  showNotice(acc.isMachineLocked ? 'تم فك قفل الجهاز' : 'تم تفعيل قفل الجهاز والـ IP');
                                  loadTabData('accounts');
                                }}
                                className={`px-2 py-1 rounded font-bold ${acc.isMachineLocked ? 'bg-amber-500/15 text-amber-600' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}
                                title={acc.lockedIp ? `مقفل على IP: ${acc.lockedIp}` : 'قفل على الجهاز والـ IP'}
                              >
                                {acc.isMachineLocked ? '🔒 مقفل' : '🔓 قفل'}
                              </button>
                              {!acc.usesProfilePassword && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const pw = prompt(`كلمة مرور جديدة لـ ${acc.username} (4+ أحرف):`);
                                    if (!pw || pw.length < 4) return;
                                    await api.put(`/rooms/${roomId}/management/accounts/${acc.id}/password`, { password: pw });
                                    showNotice('تم تغيير كلمة مرور الزائر');
                                  }}
                                  className="px-2 py-1 text-blue-600 font-bold"
                                >
                                  🔑
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.delete(`/rooms/${roomId}/management/accounts/${acc.id}`);
                                  loadTabData('accounts');
                                }}
                                className="px-2 py-1 text-rose-600 font-bold"
                              >
                                حذف
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {editingPermsAcc && (
                  <div className="p-3 rounded border bg-slate-50 dark:bg-slate-800/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">تعديل صلاحيات: {editingPermsAcc.username}</span>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setEditingPermsAcc({ ...editingPermsAcc, permissions: [] })} className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 font-bold">لون شرف فقط</button>
                        <button type="button" onClick={() => setEditingPermsAcc({ ...editingPermsAcc, permissions: DEFAULT_RANK_PERMISSIONS[editingPermsAcc.rank] || [] })} className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-bold">افتراضي</button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {PERMISSION_OPTIONS.map((p) => (
                        <label key={p.key} className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingPermsAcc.permissions.includes(p.key)}
                            onChange={(e) =>
                              setEditingPermsAcc((prev: any) => ({
                                ...prev,
                                permissions: e.target.checked ? [...prev.permissions, p.key] : prev.permissions.filter((x: string) => x !== p.key),
                              }))
                            }
                          />
                          <span>{p.label}</span>
                        </label>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.put(`/rooms/${roomId}/management/accounts/${editingPermsAcc.id}/permissions`, { permissions: editingPermsAcc.permissions });
                          showNotice('تم تحديث الصلاحيات');
                          setEditingPermsAcc(null);
                          loadTabData('accounts');
                        }}
                        className="px-4 py-1.5 rounded bg-[#2596be] text-white font-bold"
                      >
                        حفظ الصلاحيات
                      </button>
                      <button type="button" onClick={() => setEditingPermsAcc(null)} className="px-3 py-1.5 text-slate-500">إلغاء</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'banned' && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api.post(`/rooms/${roomId}/management/bans`, newBan);
                    setNewBan({ username: '', reason: 'مخالفة قوانين الغرفة', durationMinutes: 1440 });
                    loadTabData('banned');
                  }}
                  className="grid grid-cols-4 gap-2"
                >
                  <input placeholder="اسم المستخدم" value={newBan.username} onChange={(e) => setNewBan({ ...newBan, username: e.target.value })} className="h-8 px-2 rounded border bg-transparent" />
                  <input placeholder="السبب" value={newBan.reason} onChange={(e) => setNewBan({ ...newBan, reason: e.target.value })} className="h-8 px-2 rounded border bg-transparent" />
                  <select value={newBan.durationMinutes} onChange={(e) => setNewBan({ ...newBan, durationMinutes: Number(e.target.value) })} className="h-8 px-2 rounded border bg-slate-50 dark:bg-slate-800">
                    <option value={60}>ساعة</option><option value={1440}>يوم</option><option value={10080}>أسبوع</option><option value={43200}>شهر</option>
                  </select>
                  <button type="submit" className="h-8 bg-rose-600 text-white rounded font-bold">حظر</button>
                </form>
                <table className="w-full text-right border">
                  <thead className="bg-slate-100 dark:bg-slate-800"><tr><th className="p-2">المستخدم</th><th className="p-2">IP / الجهاز</th><th className="p-2">السبب</th><th className="p-2">إجراء</th></tr></thead>
                  <tbody className="divide-y">
                    {bans.map((b) => (
                      <tr key={b.id}>
                        <td className="p-2 font-bold">{b.user?.displayName || b.user?.username}</td>
                        <td className="p-2 font-mono text-[11px]" dir="ltr">{b.ipAddress || '—'}</td>
                        <td className="p-2">{b.reason}</td>
                        <td className="p-2"><button type="button" onClick={async () => { await api.delete(`/rooms/${roomId}/management/bans/${b.id}`); loadTabData('banned'); }} className="text-emerald-600 font-bold">فك الحظر</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'audit' && (
              <div className="space-y-3">
                {auditBanTarget && (
                  <div className="p-3 rounded border bg-rose-500/10 border-rose-500/30 flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-rose-600">
                      حظر من السجل: {auditBanTarget.name}
                      {auditBanTarget.ip ? ` (IP: ${auditBanTarget.ip})` : ''}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {auditBanTarget.ip && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.post(`/rooms/${roomId}/management/bans`, {
                              userId: auditBanTarget.userId,
                              ipAddress: auditBanTarget.ip,
                              reason: 'حظر IP من السجل',
                            });
                            showNotice(`تم حظر IP (${auditBanTarget.ip}) بنجاح`);
                            setAuditBanTarget(null);
                          }}
                          className="px-3 py-1 rounded bg-rose-600 text-white font-bold"
                        >
                          حظر IP
                        </button>
                      )}
                      {auditBanTarget.deviceId && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.post(`/rooms/${roomId}/management/bans`, {
                              userId: auditBanTarget.userId,
                              deviceId: auditBanTarget.deviceId,
                              reason: 'حظر جهاز من السجل',
                            });
                            showNotice('تم حظر الجهاز بنجاح');
                            setAuditBanTarget(null);
                          }}
                          className="px-3 py-1 rounded bg-amber-600 text-white font-bold"
                        >
                          حظر جهاز
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await api.post(`/rooms/${roomId}/management/bans`, {
                            userId: auditBanTarget.userId,
                            ipAddress: auditBanTarget.ip,
                            deviceId: auditBanTarget.deviceId,
                            reason: 'حظر شامل (IP + جهاز) من السجل',
                          });
                          showNotice(`تم حظر ${auditBanTarget.name} (IP + جهاز)`);
                          setAuditBanTarget(null);
                        }}
                        className="px-3 py-1 rounded bg-slate-900 text-white font-bold"
                      >
                        حظر IP + جهاز
                      </button>
                      <button type="button" onClick={() => setAuditBanTarget(null)} className="px-2 py-1 text-slate-500">إلغاء</button>
                    </div>
                  </div>
                )}
                <table className="w-full text-right border">
                  <thead className="bg-slate-100 dark:bg-slate-800"><tr><th className="p-2">الحدث</th><th className="p-2">الاسم (اضغط للحظر)</th><th className="p-2">IP</th><th className="p-2">الوقت</th></tr></thead>
                  <tbody className="divide-y">
                    {auditLogs.map((log) => {
                      const d = typeof log.details === 'string' ? (() => { try { return JSON.parse(log.details); } catch { return {}; } })() : (log.details || {});
                      const displayName = d.actorName || d.displayName || d.username || log.actorId?.slice(0, 8);
                      const ip = log.ipAddress || d.ip || '';
                      return (
                        <tr key={log.id}>
                          <td className="p-2 font-bold text-[#2596be]">{log.action === 'ROOM_ENTER' ? '🟢 دخول' : log.action === 'ROOM_LEAVE' ? '🔴 خروج' : log.action}</td>
                          <td className="p-2">
                            <button
                              type="button"
                              onClick={() => setAuditBanTarget({ userId: log.actorId, name: displayName, ip: ip || undefined, deviceId: d.deviceId })}
                              className="font-bold text-right hover:text-rose-600 underline decoration-dotted"
                              title="اضغط لحظر هذا المستخدم بالـ IP أو الجهاز"
                            >
                              {displayName}
                            </button>{' '}
                            {d.targetName ? `← ${d.targetName}` : ''} {d.rank ? `(${d.rank})` : ''}
                          </td>
                          <td className="p-2 font-mono" dir="ltr">{ip || '—'}</td>
                          <td className="p-2 text-slate-500">{new Date(log.createdAt).toLocaleString('ar-EG')}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'reports' && (
              <RoomReportsTab
                roomId={roomId}
                reports={reports}
                onReload={() => loadTabData('reports')}
                onNotice={showNotice}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
