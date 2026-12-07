import { lazy, Suspense, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getFlagUrl } from '../data/flags';
import { Lock, Search, Users, DoorOpen, ChevronDown, Mail, Save, Trash2 } from 'lucide-react';
import { AVATAR_ASSETS, renderAvatar } from '../components/AvatarPickerModal';
import { loadUserSettings, type UserChatSettings } from '../components/UserSettingsModal';
import { applyLanguage } from '../data/i18n';
import { loadSavedAccounts, storeSavedAccounts, type SavedAccount } from '../native/SavedAccounts';

const FriendsModal = lazy(() => import('../components/FriendsModal').then((module) => ({ default: module.FriendsModal })));
const ProfileModal = lazy(() => import('../components/ProfileModal').then((module) => ({ default: module.ProfileModal })));
const UserSettingsModal = lazy(() => import('../components/UserSettingsModal').then((module) => ({ default: module.UserSettingsModal })));

const AVATAR_PREFERENCE_KEY = 'seechat:preferredAvatar';

function loadPreferredAvatar() {
  try {
    const value = Number(localStorage.getItem(AVATAR_PREFERENCE_KEY));
    return Number.isInteger(value) && value >= 0 && value < AVATAR_ASSETS.length ? value : 0;
  } catch {
    return 0;
  }
}

export default function RoomsPage() {
  const navigate = useNavigate();
  const { user, token, setAuthData, logout } = useAuth();
  const [zones, setZones] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedZone, setSelectedZone] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [roomsLoadError, setRoomsLoadError] = useState('');
  const [roomsLoadAttempt, setRoomsLoadAttempt] = useState(0);

  const [joiningRoom, setJoiningRoom] = useState<any>(null);
  const [entryMode, setEntryMode] = useState<'guest' | 'member' | 'root'>('guest');
  const [nickname, setNickname] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [avatarIndex, setAvatarIndex] = useState(loadPreferredAvatar);
  const [avatarChangedForEntry, setAvatarChangedForEntry] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [showSavedAccounts, setShowSavedAccounts] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);
  const [savingAccount, setSavingAccount] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');
  const [entryError, setEntryError] = useState('');
  const [entrySuccess, setEntrySuccess] = useState('');
  const [entryLoading, setEntryLoading] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [friendRequestsCount, setFriendRequestsCount] = useState(0);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [showUserSettings, setShowUserSettings] = useState(false);
  const [userSettings, setUserSettings] = useState<UserChatSettings>(loadUserSettings);

  const isProfileOwner = Boolean(user && ((user.nameBadge && user.nameBadge !== 'NONE') || user.globalRole === 'SUPER_ADMIN'));

  useEffect(() => {
    if (!isProfileOwner) return;
    api.get('/friends').then((r) => setFriendRequestsCount((r.data?.incomingRequests || []).length)).catch(() => {});
  }, [isProfileOwner]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setRoomsLoadError('');

    Promise.allSettled([api.get('/zones'), api.get('/rooms')]).then(([zonesResult, roomsResult]) => {
      if (!active) return;
      setZones(zonesResult.status === 'fulfilled' && Array.isArray(zonesResult.value.data) ? zonesResult.value.data : []);

      if (roomsResult.status === 'fulfilled' && Array.isArray(roomsResult.value.data)) {
        setRooms(roomsResult.value.data);
      } else {
        setRooms([]);
        const error = roomsResult.status === 'rejected' ? roomsResult.reason : null;
        const serverMessage = error?.response?.data?.message;
        setRoomsLoadError(typeof serverMessage === 'string' ? serverMessage : 'تعذر الاتصال بالخادم لتحميل الغرف. تحقق من الإنترنت ثم أعد المحاولة.');
      }
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [roomsLoadAttempt]);

  const openEntry = (room: any) => {
    setJoiningRoom(room);
    setEntryError('');
    setEntrySuccess('');
    setAvatarChangedForEntry(false);
    setUsername('');
    setPassword('');
    setRoomPassword('');
    setNickname(user?.displayName || '');
    setShowAvatarPicker(false);
    setShowSavedAccounts(false);
    const signedInMember = Boolean(user && !user.username.startsWith('guest_'));
    const savedAvatarIndex = Number(user?.avatarIndex);
    setAvatarIndex(signedInMember && Number.isInteger(savedAvatarIndex) && savedAvatarIndex >= 0 && savedAvatarIndex < AVATAR_ASSETS.length
      ? savedAvatarIndex
      : loadPreferredAvatar());
    setEntryMode(signedInMember ? 'member' : 'guest');
  };

  useEffect(() => {
    if (!joiningRoom) return;
    let active = true;
    loadSavedAccounts().then((accounts) => {
      if (active) setSavedAccounts(accounts);
    }).catch((error) => {
      if (active) setEntryError(error?.message || 'تعذر تحميل الأسماء المحفوظة');
    });
    return () => { active = false; };
  }, [joiningRoom?.id]);

  const chooseAvatar = (index: number) => {
    setAvatarIndex(index);
    setAvatarChangedForEntry(true);
    setShowAvatarPicker(false);
    try {
      localStorage.setItem(AVATAR_PREFERENCE_KEY, String(index));
    } catch {}
  };

  const applyAvatarToSignedInUser = async (accessToken: string, signedInUser: any) => {
    setAuthData(accessToken, signedInUser);
    if (!avatarChangedForEntry) return;
    try {
      const { data } = await api.put('/users/me/avatar', { avatarIndex });
      setAuthData(accessToken, { ...signedInUser, ...data });
    } catch {
      // Keep login successful if saving the optional avatar preference fails.
    }
  };

  const handleEnterRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joiningRoom) return;
    setEntryError('');
    setEntrySuccess('');
    setEntryLoading(true);
    try {
      if (entryMode === 'guest') {
        if (!nickname.trim()) {
          setEntryError('يرجى كتابة الاسم المستعار');
          setEntryLoading(false);
          return;
        }
        const { data } = await api.post('/auth/guest', { nickname: nickname.trim(), avatarIndex });
        setAuthData(data.accessToken, data.user);
      } else if (entryMode === 'root') {
        const { data } = await api.post('/auth/room-login', {
          roomId: joiningRoom.id,
          username: username.trim(),
          password,
        });
        await applyAvatarToSignedInUser(data.accessToken, data.user);
      } else if (username.trim() && password) {
        const { data } = await api.post('/auth/login', { username: username.trim(), password });
        await applyAvatarToSignedInUser(data.accessToken, data.user);
      } else if (!user) {
        setEntryError('يرجى إدخال اسم المستخدم وكلمة المرور');
        setEntryLoading(false);
        return;
      } else if (avatarChangedForEntry && token) {
        await applyAvatarToSignedInUser(token, user);
      }
      navigate(`/rooms/${joiningRoom.id}`, { state: { roomPassword, room: joiningRoom } });
    } catch (err: any) {
      setEntryError(err.response?.data?.message || 'تعذر تسجيل الدخول');
    } finally {
      setEntryLoading(false);
    }
  };

  const saveCurrentAccount = async () => {
    setEntrySuccess('');
    let account: SavedAccount;
    if (entryMode === 'guest') {
      const name = nickname.trim();
      if (!name) { setEntryError('اكتب اسم الزائر أولاً ثم احفظه'); return; }
      account = { id: '', mode: 'guest', name, avatarIndex, updatedAt: Date.now() };
    } else if (entryMode === 'member') {
      const cleanUsername = username.trim();
      if (!cleanUsername || !password) {
        setEntryError('لحفظ ملف تلقائي، أدخل اسم المستخدم وكلمة مرور الملف');
        return;
      }
      account = {
        id: '', mode: 'member', name: user?.username === cleanUsername ? user.displayName : cleanUsername,
        username: cleanUsername, password, avatarIndex, updatedAt: Date.now(),
      };
    } else {
      setEntryError('حفظ حساب الروت غير متاح؛ بياناته مرتبطة بالغرفة');
      return;
    }

    setSavingAccount(true);
    setEntryError('');
    try {
      const identity = account.mode === 'member' ? account.username!.toLowerCase() : account.name.toLowerCase();
      const existing = savedAccounts.find((item) => item.mode === account.mode &&
        (item.mode === 'member' ? item.username?.toLowerCase() : item.name.toLowerCase()) === identity);
      const next = [
        { ...account, id: existing?.id || (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`) },
        ...savedAccounts.filter((item) => item.id !== existing?.id),
      ].slice(0, 30);
      await storeSavedAccounts(next);
      setSavedAccounts(next);
      setEntrySuccess('تم حفظ بيانات الدخول على هذا الجهاز');
    } catch (error: any) {
      setEntryError(error?.message || 'تعذر حفظ بيانات الدخول بشكل آمن');
    } finally {
      setSavingAccount(false);
    }
  };

  const selectSavedAccount = (account: SavedAccount) => {
    setAvatarIndex(account.avatarIndex);
    setAvatarChangedForEntry(true);
    if (account.mode === 'guest') {
      setEntryMode('guest');
      setNickname(account.name);
      setUsername('');
      setPassword('');
    } else {
      setEntryMode('member');
      setUsername(account.username || '');
      setPassword(account.password || '');
    }
    setShowSavedAccounts(false);
    setShowAvatarPicker(false);
    setEntryError('');
    setEntrySuccess('');
  };

  const deleteSavedAccount = async (id: string) => {
    const next = savedAccounts.filter((account) => account.id !== id);
    try {
      await storeSavedAccounts(next);
      setSavedAccounts(next);
    } catch (error: any) {
      setEntryError(error?.message || 'تعذر حذف الحساب المحفوظ');
    }
  };

  const filteredRooms = rooms.filter((r) => {
    if (selectedZone === 'FEATURED' && !r.isFeatured) return false;
    if (selectedZone !== 'ALL' && selectedZone !== 'FEATURED' && r.zoneId !== selectedZone) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return r.title?.toLowerCase().includes(q) || r.topic?.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#e5e7e6] dark:bg-[#03111e] text-slate-900 dark:text-slate-100">
      <header className="h-12 bg-[#2596be] text-white px-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2 font-extrabold text-lg">
          <img src="/logo.png" alt="SEEChat" className="w-7 h-7 rounded-lg object-cover shadow-sm" />
          <span>SEEChat</span>
          <span className="hidden sm:inline text-xs font-normal opacity-80">غرف الدردشة الصوتية والكتابية</span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          {user && !user.username.startsWith('guest_') && (
            <div className="flex items-center gap-2">
              {isProfileOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('/profile')}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <img src="/assets/profile-BLAUSJKj.png" alt="" className="w-4 h-4 object-contain" />
                    <span>ملفي الشخصي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFriends(true)}
                    className="relative px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white font-bold flex items-center gap-1"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>الأصدقاء</span>
                    {friendRequestsCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">{friendRequestsCount}</span>
                    )}
                  </button>
                </>
              )}
              <span className="font-bold">مرحباً، {user.displayName}</span>
              <button type="button" onClick={logout} className="px-2 py-1 rounded bg-white/20 hover:bg-white/30">خروج</button>
            </div>
          )}
          <button type="button" onClick={() => navigate('/contact')} className="rounded bg-white/20 px-2.5 py-1 font-bold hover:bg-white/30 flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5" /><span>اتصل بنا</span>
          </button>
          <button type="button" onClick={() => setShowUserSettings(true)} className="rounded bg-white/20 px-2.5 py-1 font-bold hover:bg-white/30">الإعدادات</button>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row max-w-6xl w-full mx-auto p-3 gap-3">
        {/* Zones / Countries Sidebar */}
        <aside className="w-full md:w-64 shrink-0 bg-white dark:bg-[#0b1929] border border-[#c2c3c5] dark:border-slate-800 rounded-lg overflow-hidden">
          <button
            type="button"
            onClick={() => setSelectedZone('ALL')}
            className={`w-full flex items-center justify-between px-3 py-2.5 border-b text-xs font-bold ${
              selectedZone === 'ALL' ? 'bg-[#2596be] text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span>🌐 جميع الغرف</span>
            <span>{rooms.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedZone('FEATURED')}
            className={`w-full flex items-center justify-between px-3 py-2.5 border-b text-xs font-bold ${
              selectedZone === 'FEATURED' ? 'bg-[#2596be] text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span>⭐ الغرف المميزة</span>
            <span>{rooms.filter((r) => r.isFeatured).length}</span>
          </button>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {zones.map((z) => {
              const flagFile = getFlagUrl(z.flagCode);
              const count = rooms.filter((r) => r.zoneId === z.id).length;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedZone(z.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs ${
                    selectedZone === z.id ? 'bg-[#2596be]/20 font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {flagFile ? <img src={flagFile} alt="" className="w-5 h-3.5 object-cover rounded-xs" /> : <span>{z.icon || '🌍'}</span>}
                    <span>{z.nameAr}</span>
                  </span>
                  <span className="text-slate-500">{count}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Rooms List */}
        <section className="flex-1 bg-white dark:bg-[#0b1929] border border-[#c2c3c5] dark:border-slate-800 rounded-lg flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن غرفة..."
              className="flex-1 text-xs bg-transparent focus:outline-none"
            />
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">جاري تحميل الغرف...</div>
          ) : roomsLoadError ? (
            <div role="alert" className="p-8 flex flex-col items-center gap-3 text-center text-sm text-rose-600 dark:text-rose-300">
              <p>{roomsLoadError}</p>
              <button
                type="button"
                onClick={() => setRoomsLoadAttempt((attempt) => attempt + 1)}
                className="px-4 py-2 rounded-lg bg-[#2596be] text-white font-bold"
              >
                إعادة تحميل الغرف
              </button>
            </div>
          ) : filteredRooms.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">لا توجد غرف مطابقة</div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRooms.map((r) => (
                <div
                  key={r.id}
                  onClick={() => openEntry(r)}
                  className="p-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <span>{r.title}</span>
                      {r.isLocked && <Lock className="w-3.5 h-3.5 text-rose-500" />}
                    </div>
                    {r.topic && <p className="text-xs text-slate-500 truncate">{r.topic}</p>}
                  </div>
                  <div className="flex items-center gap-3 shrink-0 text-xs">
                    <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <Users className="w-3.5 h-3.5 text-[#2596be]" />
                      {r.onlineCount || 0} / {r.capacity}
                    </span>
                    <span className="px-3 py-1 rounded bg-[#2596be] text-white font-bold flex items-center gap-1">
                      <DoorOpen className="w-3.5 h-3.5" />
                      دخول
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Room Entry Modal */}
      {joiningRoom && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center overflow-y-auto p-3" onClick={() => setJoiningRoom(null)}>
          <form
            onSubmit={handleEnterRoom}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl p-4 space-y-3 shadow-2xl"
          >
            <h3 className="font-bold text-base text-center">{joiningRoom.title}</h3>
            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
              {[
                { id: 'guest', label: 'زائر (نك نيم)' },
                { id: 'member', label: 'صاحب ملف' },
                { id: 'root', label: 'روت / إدارة' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setEntryMode(m.id as any)}
                  className={`flex-1 py-1.5 rounded-md transition ${
                    entryMode === m.id ? 'bg-[#2596be] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {entryError && <div className="rounded-lg bg-rose-100 px-3 py-2 text-xs font-bold text-rose-700">{entryError}</div>}
            {entrySuccess && <div className="rounded-lg bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">{entrySuccess}</div>}

            <div className="space-y-2">
              <div className="relative flex items-stretch gap-2">
                {entryMode === 'guest' ? (
                  <input type="text" required value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="اكتب الاسم المستعار" className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700" />
                ) : entryMode === 'member' && user && !user.username.startsWith('guest_') && !username ? (
                  <div className="flex h-11 min-w-0 flex-1 items-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs text-emerald-800 dark:text-emerald-300">مسجل باسم: <strong className="mr-1 truncate">{user.displayName}</strong></div>
                ) : (
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اسم المستخدم" className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700" />
                )}
                <button type="button" onClick={() => setShowAvatarPicker((value) => !value)} aria-label="اختيار الأفاتار" aria-expanded={showAvatarPicker} className="flex h-11 w-14 shrink-0 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                  {renderAvatar(avatarIndex, 'size-8')}
                  <ChevronDown className="h-3 w-3" />
                </button>
                {showAvatarPicker && (
                  <div className="avatar-picker-scroll absolute right-0 top-[calc(100%+0.5rem)] z-[70] w-[min(19rem,calc(100vw-3rem))] max-h-52 overflow-y-auto rounded-xl border border-slate-300 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                    <div className="grid grid-cols-7 gap-1.5">
                      {AVATAR_ASSETS.map((_, index) => (
                        <button key={index} type="button" onClick={() => chooseAvatar(index)} aria-label={`اختيار الصورة ${index + 1}`} aria-pressed={avatarIndex === index} className={`flex aspect-square items-center justify-center rounded-lg border ${avatarIndex === index ? 'border-[#2596be] bg-[#2596be]/15 ring-1 ring-[#2596be]' : 'border-slate-200 hover:border-[#2596be] dark:border-slate-700'}`}>
                          {renderAvatar(index, 'size-7')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => { setShowSavedAccounts((value) => !value); setShowAvatarPicker(false); }}
                  aria-expanded={showSavedAccounts}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Save className="h-4 w-4" /> الأسماء المحفوظة
                </button>
                <span className="text-[10px] text-slate-500">{savedAccounts.length} حساب</span>
                {showSavedAccounts && (
                  <div className="absolute right-0 top-[calc(100%+0.4rem)] z-[80] w-full max-h-60 overflow-y-auto rounded-xl border border-slate-300 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                    <button type="button" disabled={savingAccount} onClick={saveCurrentAccount} className="mb-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#2596be] px-3 py-2 text-xs font-bold text-white disabled:opacity-60">
                      <Save className="h-3.5 w-3.5" />{savingAccount ? 'جاري الحفظ...' : 'حفظ بيانات الدخول الحالية'}
                    </button>
                    {savedAccounts.length === 0 ? (
                      <p className="py-3 text-center text-xs text-slate-500">لا توجد أسماء محفوظة بعد</p>
                    ) : savedAccounts.map((account) => (
                      <div key={account.id} className="mb-1 flex items-center gap-2 rounded-lg border border-slate-200 p-1.5 dark:border-slate-700">
                        <button type="button" onClick={() => selectSavedAccount(account)} className="flex min-w-0 flex-1 items-center gap-2 rounded-md p-1 text-right hover:bg-slate-100 dark:hover:bg-slate-800">
                          {renderAvatar(account.avatarIndex, 'size-8 shrink-0')}
                          <span className="min-w-0 flex-1 truncate text-xs font-bold">{account.name}</span>
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] ${account.mode === 'guest' ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'}`}>
                            {account.mode === 'guest' ? 'زائر' : 'ملف'}
                          </span>
                        </button>
                        <button type="button" onClick={() => deleteSavedAccount(account.id)} aria-label={`حذف ${account.name}`} className="rounded p-1.5 text-slate-500 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-900/30">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {entryMode !== 'guest' && !(entryMode === 'member' && user && !user.username.startsWith('guest_') && !username) && (
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" className="h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700" />
              )}
              <p className="text-[10px] text-slate-500">اضغط على الصورة لفتح كل الأفاتارات. اختيارك يُحفظ لاستخدامه لاحقاً.</p>
            </div>

            {joiningRoom.hasPassword && (
              <input
                type="password"
                value={roomPassword}
                onChange={(e) => setRoomPassword(e.target.value)}
                placeholder="كلمة مرور الغرفة"
                className="w-full h-9 px-3 rounded border bg-transparent text-sm"
              />
            )}

            <div className="flex gap-2">
              <button type="submit" disabled={entryLoading} className="flex-1 h-9 rounded bg-[#2596be] text-white font-bold text-sm">
                {entryLoading ? 'جاري الدخول...' : 'دخول الغرفة'}
              </button>
              <button type="button" onClick={() => setJoiningRoom(null)} className="px-4 h-9 rounded border text-xs">إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {showFriends && (
        <Suspense fallback={null}>
          <FriendsModal
            open
            onClose={() => setShowFriends(false)}
            onOpenProfile={(uid) => {
              setShowFriends(false);
              setProfileUserId(uid);
            }}
            onRequestsCountChange={setFriendRequestsCount}
          />
        </Suspense>
      )}

      {profileUserId && (
        <Suspense fallback={null}>
          <ProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />
        </Suspense>
      )}

      {showUserSettings && (
        <Suspense fallback={null}>
          <UserSettingsModal
            initial={userSettings}
            onClose={() => setShowUserSettings(false)}
            onSave={(next) => { setUserSettings(next); applyLanguage(next.language); }}
          />
        </Suspense>
      )}
    </div>
  );
}
