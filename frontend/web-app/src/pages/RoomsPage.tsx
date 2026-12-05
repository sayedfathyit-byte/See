import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getFlagUrl } from '../data/flags';
import { Lock, Search, Users, DoorOpen } from 'lucide-react';
import { FriendsModal } from '../components/FriendsModal';
import { ProfileModal } from '../components/ProfileModal';

export default function RoomsPage() {
  const navigate = useNavigate();
  const { user, setAuthData, logout } = useAuth();
  const [zones, setZones] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedZone, setSelectedZone] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [joiningRoom, setJoiningRoom] = useState<any>(null);
  const [entryMode, setEntryMode] = useState<'guest' | 'member' | 'root'>('guest');
  const [nickname, setNickname] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [entryError, setEntryError] = useState('');
  const [entryLoading, setEntryLoading] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [friendRequestsCount, setFriendRequestsCount] = useState(0);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  const isProfileOwner = Boolean(user && ((user.nameBadge && user.nameBadge !== 'NONE') || user.globalRole === 'SUPER_ADMIN'));

  useEffect(() => {
    if (!isProfileOwner) return;
    api.get('/friends').then((r) => setFriendRequestsCount((r.data?.incomingRequests || []).length)).catch(() => {});
  }, [isProfileOwner]);

  useEffect(() => {
    Promise.all([api.get('/zones'), api.get('/rooms')])
      .then(([zRes, rRes]) => {
        setZones(zRes.data || []);
        setRooms(rRes.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const openEntry = (room: any) => {
    setJoiningRoom(room);
    setEntryError('');
    setNickname(user?.displayName || '');
    setEntryMode(user && !user.username.startsWith('guest_') ? 'member' : 'guest');
  };

  const handleEnterRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joiningRoom) return;
    setEntryError('');
    setEntryLoading(true);
    try {
      if (entryMode === 'guest') {
        if (!nickname.trim()) {
          setEntryError('يرجى كتابة الاسم المستعار');
          setEntryLoading(false);
          return;
        }
        const { data } = await api.post('/auth/guest', { nickname: nickname.trim() });
        setAuthData(data.accessToken, data.user);
      } else if (entryMode === 'root') {
        const { data } = await api.post('/auth/room-login', {
          roomId: joiningRoom.id,
          username: username.trim(),
          password,
        });
        setAuthData(data.accessToken, data.user);
      } else if (username.trim() && password) {
        const { data } = await api.post('/auth/login', { username: username.trim(), password });
        setAuthData(data.accessToken, data.user);
      } else if (!user) {
        setEntryError('يرجى إدخال اسم المستخدم وكلمة المرور');
        setEntryLoading(false);
        return;
      }
      navigate(`/rooms/${joiningRoom.id}`, { state: { roomPassword } });
    } catch (err: any) {
      setEntryError(err.response?.data?.message || 'تعذر تسجيل الدخول');
    } finally {
      setEntryLoading(false);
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
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setJoiningRoom(null)}>
          <form
            onSubmit={handleEnterRoom}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 space-y-4 shadow-2xl"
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

            {entryError && <div className="p-2 rounded bg-rose-100 text-rose-700 text-xs font-bold">{entryError}</div>}

            {entryMode === 'guest' ? (
              <input
                type="text"
                required
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="اكتب الاسم المستعار"
                className="w-full h-9 px-3 rounded border bg-transparent text-sm"
              />
            ) : (
              <div className="space-y-2">
                {user && !user.username.startsWith('guest_') && !username && (
                  <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs">
                    مسجل حالياً باسم: <strong>{user.displayName}</strong>
                  </div>
                )}
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اسم المستخدم" className="w-full h-9 px-3 rounded border bg-transparent text-sm" />
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" className="w-full h-9 px-3 rounded border bg-transparent text-sm" />
              </div>
            )}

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

      <FriendsModal
        open={showFriends}
        onClose={() => setShowFriends(false)}
        onOpenProfile={(uid) => {
          setShowFriends(false);
          setProfileUserId(uid);
        }}
        onRequestsCountChange={setFriendRequestsCount}
      />

      {profileUserId && (
        <ProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />
      )}
    </div>
  );
}
