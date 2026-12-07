import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getFlagUrl } from '../data/flags';
import { Lock, Search, Users, ChevronDown, Mail, Save, Trash2, Heart, Home, MoreHorizontal, Star } from 'lucide-react';
import { AVATAR_ASSETS, renderAvatar } from '../components/AvatarPickerModal';
import { loadUserSettings, type UserChatSettings } from '../components/UserSettingsModal';
import { applyLanguage } from '../data/i18n';
import { loadSavedAccounts, storeSavedAccounts, type SavedAccount } from '../native/SavedAccounts';

const FriendsModal = lazy(() => import('../components/FriendsModal').then((module) => ({ default: module.FriendsModal })));
const ProfileModal = lazy(() => import('../components/ProfileModal').then((module) => ({ default: module.ProfileModal })));
const UserSettingsModal = lazy(() => import('../components/UserSettingsModal').then((module) => ({ default: module.UserSettingsModal })));

const AVATAR_PREFERENCE_KEY = 'seechat:preferredAvatar';
const FAVORITE_ROOMS_KEY = 'seechat:favoriteRooms';

function loadFavoriteRoomIds(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(FAVORITE_ROOMS_KEY) || '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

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
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [favoriteRoomIds, setFavoriteRoomIds] = useState<string[]>(loadFavoriteRoomIds);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showMobileMore, setShowMobileMore] = useState(false);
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

  const toggleFavoriteRoom = (roomId: string) => {
    setFavoriteRoomIds((previous) => {
      const next = previous.includes(roomId) ? previous.filter((id) => id !== roomId) : [...previous, roomId];
      try { localStorage.setItem(FAVORITE_ROOMS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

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
    if (showFavorites && !favoriteRoomIds.includes(r.id)) return false;
    if (selectedZone === 'FEATURED' && !r.isFeatured) return false;
    if (selectedZone !== 'ALL' && selectedZone !== 'FEATURED' && r.zoneId !== selectedZone) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return r.title?.toLowerCase().includes(q) || r.topic?.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div dir="rtl" className="min-h-dvh flex flex-col bg-[#090b0e] text-slate-100 pb-24 md:pb-0">
      <header className="h-12 shrink-0 bg-[#1e334b] text-white px-3 md:px-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2 font-extrabold text-lg">
          <img src="/logo.png" alt="SEEChat" className="w-7 h-7 rounded-lg object-cover shadow-sm" />
          <span>SEEChat</span>
          <span className="hidden sm:inline text-xs font-normal opacity-80">غرف الدردشة الصوتية والكتابية</span>
        </div>
        <div className="hidden md:flex items-center gap-3 text-xs">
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

      <div className="flex-1 flex min-h-0 flex-col md:flex-row max-w-6xl w-full mx-auto p-0 md:p-3 gap-0 md:gap-3">
        {/* Zones / Countries Sidebar */}
        <aside className="hidden md:block w-full md:w-64 shrink-0 bg-[#111418] border border-[#272b30] rounded-lg overflow-hidden text-slate-200">
          <button
            type="button"
            onClick={() => setSelectedZone('ALL')}
            className={`w-full flex items-center justify-between px-3 py-2.5 border-b text-xs font-bold ${
              selectedZone === 'ALL' ? 'bg-[#1e334b] text-white' : 'hover:bg-white/5'
            }`}
          >
            <span>🌐 جميع الغرف</span>
            <span>{rooms.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedZone('FEATURED')}
            className={`w-full flex items-center justify-between px-3 py-2.5 border-b text-xs font-bold ${
              selectedZone === 'FEATURED' ? 'bg-[#1e334b] text-white' : 'hover:bg-white/5'
            }`}
          >
            <span>⭐ الغرف المميزة</span>
            <span>{rooms.filter((r) => r.isFeatured).length}</span>
          </button>
          <div className="divide-y divide-[#24282d]">
            {zones.map((z) => {
              const flagFile = getFlagUrl(z.flagCode);
              const count = rooms.filter((r) => r.zoneId === z.id).length;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedZone(z.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs ${
                    selectedZone === z.id ? 'bg-[#1e334b] font-bold' : 'hover:bg-white/5'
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
        <section className="flex-1 min-h-0 bg-[#0c0e11] md:bg-[#111418] border-y md:border border-[#25292e] md:rounded-lg flex flex-col overflow-hidden text-slate-200">
          <div className="md:hidden flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[#25292e] px-2 py-1.5">
            <button type="button" onClick={() => { setSelectedZone('ALL'); setShowFavorites(false); }} className={`shrink-0 rounded px-2.5 py-1 text-[11px] font-bold ${selectedZone === 'ALL' && !showFavorites ? 'bg-[#1e334b] text-white' : 'text-slate-400'}`}>كل الغرف</button>
            <button type="button" onClick={() => { setSelectedZone('FEATURED'); setShowFavorites(false); }} className={`shrink-0 rounded px-2.5 py-1 text-[11px] font-bold ${selectedZone === 'FEATURED' ? 'bg-[#1e334b] text-white' : 'text-slate-400'}`}>مميزة</button>
            {zones.map((z) => {
              const flagFile = getFlagUrl(z.flagCode);
              return <button key={z.id} type="button" onClick={() => { setSelectedZone(z.id); setShowFavorites(false); }} className={`flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] ${selectedZone === z.id ? 'bg-[#1e334b] text-white' : 'text-slate-400'}`}>{flagFile ? <img src={flagFile} alt="" className="h-3 w-4 object-cover" /> : <span>{z.icon || '🌍'}</span>}{z.nameAr}</button>;
            })}
          </div>
          <div className="shrink-0 p-2.5 border-b border-[#25292e] flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن غرفة..."
              ref={searchInputRef}
              className="flex-1 text-xs bg-transparent text-slate-100 placeholder:text-slate-500 focus:outline-none"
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
            <div className="divide-y divide-[#202429]">
              {filteredRooms.map((r) => (
                <div key={r.id} className="flex min-h-12 items-center gap-1 px-2 hover:bg-white/[0.035]">
                  <button type="button" onClick={() => openEntry(r)} className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-right">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e334b] text-[11px] text-slate-300"><Users className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[13px] font-bold text-slate-200"><span className="truncate">{r.title}</span>{r.isLocked && <Lock className="h-3 w-3 shrink-0 text-amber-400" />}</span>
                      {r.topic && <span className="block truncate text-[10px] text-slate-500">{r.topic}</span>}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-[11px] text-slate-500"><Users className="h-3.5 w-3.5" />{r.onlineCount || 0}</span>
                  </button>
                  <button type="button" onClick={() => toggleFavoriteRoom(r.id)} aria-label={favoriteRoomIds.includes(r.id) ? 'إزالة من المفضلة' : 'إضافة للمفضلة'} aria-pressed={favoriteRoomIds.includes(r.id)} className={`flex h-9 w-9 shrink-0 items-center justify-center ${favoriteRoomIds.includes(r.id) ? 'text-amber-400' : 'text-slate-600 hover:text-amber-300'}`}><Star className={`h-5 w-5 ${favoriteRoomIds.includes(r.id) ? 'fill-current' : ''}`} /></button>
                  <button type="button" onClick={() => openEntry(r)} className="shrink-0 rounded bg-[#1e334b] px-2.5 py-1 text-[11px] font-bold text-slate-100 hover:bg-[#294969]">دخول</button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+3.35rem)] z-30 flex items-center justify-between border-t border-[#171a1e] bg-[#0b0d10] px-3 py-1 text-[10px] text-slate-500 md:hidden">
        <span>{filteredRooms.length} غرفة</span>
        <span className="flex items-center gap-1"><Users className="h-3 w-3" />{rooms.reduce((total, room) => total + (Number(room.onlineCount) || 0), 0)} مستخدم</span>
      </div>
      {showMobileMore && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.4rem)] right-3 z-50 w-48 overflow-hidden rounded-lg border border-[#30353b] bg-[#15191e] py-1 shadow-2xl md:hidden">
          <button type="button" onClick={() => { setShowMobileMore(false); setShowUserSettings(true); }} className="w-full px-3 py-2.5 text-right text-xs hover:bg-white/5">⚙️ الإعدادات</button>
          <button type="button" onClick={() => { setShowMobileMore(false); navigate('/contact'); }} className="w-full px-3 py-2.5 text-right text-xs hover:bg-white/5">✉️ اتصل بنا</button>
          {user && <button type="button" onClick={() => { setShowMobileMore(false); logout(); }} className="w-full px-3 py-2.5 text-right text-xs text-rose-300 hover:bg-white/5">🚪 خروج من الحساب</button>}
        </div>
      )}
      <nav aria-label="التنقل" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#233041] bg-[#102033] pb-[max(env(safe-area-inset-bottom),4px)] text-slate-400 md:hidden">
        <button type="button" onClick={() => { setShowFavorites(false); setSelectedZone('ALL'); setShowMobileMore(false); }} className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] ${!showFavorites ? 'text-slate-100' : ''}`}><Home className="h-5 w-5" />الغرف</button>
        <button type="button" onClick={() => { setShowFavorites(false); setShowMobileMore(false); searchInputRef.current?.focus(); }} className="flex flex-col items-center gap-0.5 py-1.5 text-[10px]"><Search className="h-5 w-5" />بحث</button>
        <button type="button" onClick={() => { setShowFavorites(true); setSelectedZone('ALL'); setShowMobileMore(false); }} className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] ${showFavorites ? 'text-rose-300' : ''}`}><Heart className={`h-5 w-5 ${showFavorites ? 'fill-current' : ''}`} />المفضلة</button>
        <button type="button" onClick={() => setShowMobileMore((value) => !value)} aria-expanded={showMobileMore} className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] ${showMobileMore ? 'text-slate-100' : ''}`}><MoreHorizontal className="h-5 w-5" />المزيد</button>
      </nav>

      {/* Room Entry Modal */}
      {joiningRoom && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center overflow-y-auto p-3" onClick={() => setJoiningRoom(null)}>
          <form
            onSubmit={handleEnterRoom}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain bg-[#171a1d] text-slate-100 border border-[#343a40] rounded-md p-3.5 space-y-3 shadow-2xl"
          >
            <h3 className="font-bold text-sm text-center">{joiningRoom.title}</h3>
            <div className="flex rounded-md bg-[#30465d] p-1 text-xs font-bold">
              {[
                { id: 'guest', label: 'زائر' },
                { id: 'member', label: 'عضو' },
                { id: 'root', label: 'مسجل' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setEntryMode(m.id as any)}
                  className={`flex-1 py-1.5 rounded-md transition ${
                    entryMode === m.id ? 'bg-[#7d8996] text-white shadow-inner' : 'text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {entryError && <div className="rounded bg-rose-900/50 px-3 py-2 text-xs font-bold text-rose-200">{entryError}</div>}
            {entrySuccess && <div className="rounded bg-emerald-900/50 px-3 py-2 text-xs font-bold text-emerald-200">{entrySuccess}</div>}

            <div className="space-y-2">
              <div className="relative flex items-stretch gap-2">
                {entryMode === 'guest' ? (
                  <input type="text" required value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="اكتب الاسم المستعار" className="h-10 min-w-0 flex-1 rounded border border-[#41464c] bg-[#101215] px-3 text-sm text-white placeholder:text-slate-500" />
                ) : entryMode === 'member' && user && !user.username.startsWith('guest_') && !username ? (
                  <div className="flex h-10 min-w-0 flex-1 items-center rounded border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs text-emerald-200">مسجل باسم: <strong className="mr-1 truncate">{user.displayName}</strong></div>
                ) : (
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اسم المستخدم" className="h-10 min-w-0 flex-1 rounded border border-[#41464c] bg-[#101215] px-3 text-sm text-white placeholder:text-slate-500" />
                )}
                <button type="button" onClick={() => setShowAvatarPicker((value) => !value)} aria-label="اختيار الأفاتار" aria-expanded={showAvatarPicker} className="flex h-10 w-12 shrink-0 items-center justify-center gap-1 rounded border border-[#41464c] bg-[#101215]">
                  {renderAvatar(avatarIndex, 'size-8')}
                  <ChevronDown className="h-3 w-3" />
                </button>
                {showAvatarPicker && (
                  <div className="avatar-picker-scroll absolute right-0 top-[calc(100%+0.5rem)] z-[70] w-[min(19rem,calc(100vw-3rem))] max-h-52 overflow-y-auto rounded-md border border-[#41464c] bg-[#171a1d] p-2 shadow-2xl">
                    <div className="grid grid-cols-7 gap-1.5">
                      {AVATAR_ASSETS.map((_, index) => (
                        <button key={index} type="button" onClick={() => chooseAvatar(index)} aria-label={`اختيار الصورة ${index + 1}`} aria-pressed={avatarIndex === index} className={`flex aspect-square items-center justify-center rounded border ${avatarIndex === index ? 'border-[#80b8ef] bg-[#30465d] ring-1 ring-[#80b8ef]' : 'border-[#333940] hover:border-[#80b8ef]'}`}>
                          {renderAvatar(index, 'size-7')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <button
                    type="button"
                    onClick={() => { setShowSavedAccounts((value) => !value); setShowAvatarPicker(false); }}
                    aria-expanded={showSavedAccounts}
                    aria-controls="saved-entry-accounts"
                    className="flex h-10 min-w-0 items-center justify-between gap-2 rounded border border-[#41464c] bg-[#101215] px-3 text-right text-xs font-bold text-slate-100 hover:border-[#80b8ef] hover:bg-white/5"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Save className="h-4 w-4 shrink-0 text-sky-300" />
                      <span className="truncate">اختر اسمًا محفوظًا</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-[#30465d] px-2 py-0.5 text-[10px] text-slate-200">{savedAccounts.length}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${showSavedAccounts ? 'rotate-180' : ''}`} />
                  </button>
                  <button type="button" disabled={savingAccount} onClick={saveCurrentAccount} className="inline-flex h-10 items-center justify-center gap-1.5 rounded border border-[#41464c] bg-[#30465d] px-3 text-xs font-bold text-white disabled:opacity-60">
                    <Save className="h-3.5 w-3.5" />{savingAccount ? 'جاري الحفظ...' : 'حفظ'}
                  </button>
                </div>
                {showSavedAccounts && (
                  <div id="saved-entry-accounts" className="max-h-48 overflow-y-auto rounded-md border border-[#41464c] bg-[#111417] p-2">
                    {savedAccounts.length === 0 ? (
                      <p className="py-3 text-center text-xs text-slate-400">لا توجد أسماء محفوظة. اكتب بياناتك ثم اضغط «حفظ».</p>
                    ) : savedAccounts.map((account) => (
                      <div key={account.id} className="mb-1 flex min-h-11 items-center gap-2 rounded border border-[#30353b] p-1.5 last:mb-0">
                        <button type="button" onClick={() => selectSavedAccount(account)} className="flex min-w-0 min-h-9 flex-1 items-center gap-2 rounded px-1.5 text-right hover:bg-white/5">
                          {renderAvatar(account.avatarIndex, 'size-8 shrink-0')}
                          <span className="min-w-0 flex-1 truncate text-xs font-bold">{account.name}</span>
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] ${account.mode === 'guest' ? 'bg-slate-700 text-slate-200' : 'bg-emerald-900/60 text-emerald-200'}`}>
                            {account.mode === 'guest' ? 'زائر' : 'ملف'}
                          </span>
                        </button>
                        <button type="button" onClick={() => deleteSavedAccount(account.id)} aria-label={`حذف ${account.name}`} className="rounded p-2 text-slate-500 hover:bg-rose-900/40 hover:text-rose-300">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {entryMode !== 'guest' && !(entryMode === 'member' && user && !user.username.startsWith('guest_') && !username) && (
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" className="h-10 w-full rounded border border-[#41464c] bg-[#101215] px-3 text-sm text-white placeholder:text-slate-500" />
              )}
              <p className="text-[10px] text-slate-500">اختيار الصورة يُحفظ لاستخدامه لاحقاً.</p>
            </div>

            {joiningRoom.hasPassword && (
              <input
                type="password"
                value={roomPassword}
                onChange={(e) => setRoomPassword(e.target.value)}
                placeholder="كلمة مرور الغرفة"
                className="w-full h-9 px-3 rounded border border-[#41464c] bg-[#101215] text-sm text-white"
              />
            )}

            <div className="flex gap-2">
              <button type="submit" disabled={entryLoading} className="flex-1 h-9 rounded bg-[#25394f] text-white font-bold text-sm">
                {entryLoading ? 'جاري الدخول...' : 'دخول الغرفة'}
              </button>
              <button type="button" onClick={() => setJoiningRoom(null)} className="px-4 h-9 rounded border border-[#41464c] bg-[#101215] text-xs text-slate-300">إلغاء</button>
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
