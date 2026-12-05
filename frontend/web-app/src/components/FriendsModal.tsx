import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Users, UserPlus, Check, Trash2, DoorOpen } from 'lucide-react';
import { api } from '../api/client';

interface FriendsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenProfile?: (userId: string) => void;
  onRequestsCountChange?: (count: number) => void;
}

export function FriendsModal({ open, onClose, onOpenProfile, onRequestsCountChange }: FriendsModalProps) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'friends' | 'requests'>('friends');
  const [loading, setLoading] = useState(false);
  const [friends, setFriends] = useState<any[]>([]);
  const [incoming, setIncoming] = useState<any[]>([]);
  const [outgoing, setOutgoing] = useState<any[]>([]);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/friends');
      setFriends(data.friends || []);
      setIncoming(data.incomingRequests || []);
      setOutgoing(data.outgoingRequests || []);
      onRequestsCountChange?.((data.incomingRequests || []).length);
    } catch (err: any) {
      setError(err.response?.data?.message || 'تعذر تحميل قائمة الأصدقاء');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) load();
  }, [open]);

  if (!open) return null;

  const respond = async (requestId: string, action: 'ACCEPT' | 'REJECT') => {
    try {
      await api.post(`/friends/respond/${requestId}`, { action });
      await load();
    } catch {}
  };

  const removeFriend = async (userId: string) => {
    try {
      await api.delete(`/friends/${userId}`);
      await load();
    } catch {}
  };

  const onlineFriends = friends.filter((f) => f.isOnline);
  const offlineFriends = friends.filter((f) => !f.isOnline);

  return (
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-3" onClick={onClose}>
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[85vh] flex flex-col bg-[#111315] text-slate-100 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden"
      >
        <div className="h-12 bg-[#1c324e] px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-bold text-sm text-white">
            <Users className="w-4 h-4 text-sky-300" />
            <span>الأصدقاء والأصحاب ({friends.length})</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-800 bg-[#171a1e] text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`flex-1 py-2.5 flex items-center justify-center gap-1.5 ${tab === 'friends' ? 'text-sky-400 border-b-2 border-sky-400 bg-white/5' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>الأصدقاء ({friends.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`flex-1 py-2.5 flex items-center justify-center gap-1.5 ${tab === 'requests' ? 'text-amber-400 border-b-2 border-amber-400 bg-white/5' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>الطلبات ({incoming.length})</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {error && <div className="p-2.5 rounded-lg bg-rose-500/15 text-rose-300 text-xs">{error}</div>}
          {loading && <div className="text-center text-xs text-slate-400 py-6">جاري التحميل...</div>}

          {!loading && tab === 'friends' && (
            <>
              {friends.length === 0 && (
                <div className="text-center text-xs text-slate-400 py-10">
                  لا يوجد أصدقاء بعد. يمكنك إضافة أصحاب الملفات من داخل ملفهم الشخصي.
                </div>
              )}

              {onlineFriends.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-emerald-400 px-1">متصلون الآن ({onlineFriends.length})</div>
                  {onlineFriends.map((f) => (
                    <div key={f.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#1a1e24] border border-slate-800">
                      <button
                        type="button"
                        onClick={() => onOpenProfile?.(f.id)}
                        className="flex items-center gap-2.5 min-w-0 text-right"
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-white truncate">{f.displayName}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {f.currentRoom ? `متواجد في: ${f.currentRoom.title}` : 'متصل في الشات'}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {f.currentRoom && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              navigate(`/room/${f.currentRoom.id}`);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"
                          >
                            <DoorOpen className="w-3 h-3" />
                            <span>دخول الغرفة</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeFriend(f.id)}
                          title="إزالة صديق"
                          className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {offlineFriends.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-400 px-1">غير متصلين ({offlineFriends.length})</div>
                  {offlineFriends.map((f) => (
                    <div key={f.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#16191d] border border-slate-800/70 opacity-80">
                      <button
                        type="button"
                        onClick={() => onOpenProfile?.(f.id)}
                        className="flex items-center gap-2.5 min-w-0 text-right"
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-slate-200 truncate">{f.displayName}</div>
                          <div className="text-[11px] text-slate-500 truncate">{f.mood || 'غير متصل'}</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFriend(f.id)}
                        title="إزالة صديق"
                        className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {!loading && tab === 'requests' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-amber-400 px-1">طلبات واردة ({incoming.length})</div>
                {incoming.length === 0 && <div className="text-xs text-slate-500 px-1">لا توجد طلبات واردة.</div>}
                {incoming.map((r) => (
                  <div key={r.requestId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#1a1e24] border border-slate-800">
                    <span className="font-bold text-xs text-white truncate">{r.user?.displayName}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => respond(r.requestId, 'ACCEPT')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        <span>قبول</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => respond(r.requestId, 'REJECT')}
                        className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 text-[11px] font-bold"
                      >
                        رفض
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {outgoing.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-400 px-1">طلبات مرسلة ({outgoing.length})</div>
                  {outgoing.map((r) => (
                    <div key={r.requestId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#16191d] border border-slate-800">
                      <span className="text-xs text-slate-300 truncate">{r.user?.displayName}</span>
                      <button
                        type="button"
                        onClick={() => removeFriend(r.user?.id)}
                        className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-[11px] font-bold"
                      >
                        إلغاء الطلب
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
