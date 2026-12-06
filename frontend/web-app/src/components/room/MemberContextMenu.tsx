import { useEffect, useState } from 'react';
import { Ban, Crown, Flag, MessageCircle, Mic, ShieldAlert, UserX, VolumeX } from 'lucide-react';
import { DEFAULT_RANK_PERMISSIONS } from '../../data/permissions';
import { RANK_INFO } from './roomConstants';

interface MemberContextMenuProps {
  menu: { participant: any; x: number; y: number } | null;
  roomOwnerUserId?: string;
  currentUser: any;
  isMod: boolean;
  myPower: number;
  canGrantRanks: boolean;
  ignoredUsers: Set<string>;
  hasPerm: (perm: string) => boolean;
  onClose: () => void;
  onShowProfile: (userId: string) => void;
  onOpenPrivateChat: (participant: any) => void;
  onMention: (name: string) => void;
  onOpenGift: (target: { id: string; name: string }) => void;
  onOpenTransfer: (target: { id: string; name: string }) => void;
  onOpenReport: (target: { userId: string; name: string }) => void;
  onToggleIgnore: (userId: string) => void;
  onEmitSocket: (event: string, payload: any) => void;
  onOpenRankModal: (participant: any, defaultPerms: string[]) => void;
}

export function MemberContextMenu(props: MemberContextMenuProps) {
  const { menu, roomOwnerUserId, currentUser, isMod, myPower, canGrantRanks, ignoredUsers, hasPerm, onClose } = props;
  const [actionMode, setActionMode] = useState<'restriction' | 'ban' | 'warning' | null>(null);
  const [selectedRestrictions, setSelectedRestrictions] = useState<string[]>([]);
  const [banDuration, setBanDuration] = useState(1440);
  const [banReason, setBanReason] = useState('');
  const [warningText, setWarningText] = useState('');
  useEffect(() => {
    if (menu) {
      setSelectedRestrictions(Array.isArray(menu.participant.restrictions) ? menu.participant.restrictions : []);
      setActionMode(null);
      setBanReason('');
      setWarningText('');
    }
  }, [menu]);
  if (!menu) return null;

  const target = menu.participant;
  const targetName = target.user?.displayName || target.user?.username || '';
  const targetPower = RANK_INFO[target.rank]?.power ?? 0;
  const isTargetOwner = target.rank === 'OWNER' || target.userId === roomOwnerUserId;
  const canModerateTarget = isMod && !isTargetOwner && myPower > targetPower;
  const isTargetIgnored = ignoredUsers.has(target.userId);
  const restrictionOptions = [
    { id: 'CHAT', label: 'منع الكتابة وإرسال الصور' },
    { id: 'MIC', label: 'منع التحدث بالمايك' },
    { id: 'LISTEN', label: 'منع سماع صوت الغرفة' },
  ];
  const canTransferToMod =
    Boolean((currentUser?.nameBadge && currentUser.nameBadge !== 'NONE') || currentUser?.globalRole === 'SUPER_ADMIN') &&
    ['OWNER', 'MASTER_ROOT', 'ROOT', 'SUPER_ADMIN', 'ADMIN'].includes(target.rank);

  return (
    <div className="fixed inset-0 z-50" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }}>
      {actionMode ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
          <section dir="rtl" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            {actionMode === 'restriction' ? <>
              <h2 className="mb-1 text-lg font-black">إيقاف عضو</h2>
              <p className="mb-4 text-xs text-slate-500">تظل القيود خاصة بهذه الغرفة حتى يرفعها مشرف.</p>
              <div className="space-y-2">
                {restrictionOptions.map((option) => (
                  <label key={option.id} className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm">
                    <input type="checkbox" checked={selectedRestrictions.includes(option.id)} onChange={(e) => setSelectedRestrictions((prev) => e.target.checked ? [...new Set([...prev, option.id])] : prev.filter((item) => item !== option.id))} />
                    {option.label}
                  </label>
                ))}
              </div>
              <div className="mt-5 flex gap-2">
                <button type="button" onClick={() => { props.onEmitSocket('RestrictUser', { targetUserId: target.userId, restrictions: selectedRestrictions }); onClose(); }} className="flex-1 rounded-lg bg-[#2596be] px-3 py-2 font-bold text-white">حفظ الإيقاف</button>
                <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2">إلغاء</button>
              </div>
            </> : actionMode === 'ban' ? <>
              <h2 className="mb-1 text-lg font-black">حظر {targetName}</h2>
              <p className="mb-3 text-xs text-slate-500">الحظر يمنعه من دخول هذه الغرفة حتى انتهاء المدة.</p>
              <label className="mb-3 block text-xs font-bold">المدة
                <select value={banDuration} onChange={(e) => setBanDuration(Number(e.target.value))} className="mt-1 w-full rounded-lg border bg-transparent p-2 text-sm">
                  <option value={15}>15 دقيقة</option><option value={60}>ساعة</option><option value={1440}>يوم</option><option value={10080}>7 أيام</option><option value={0}>دائم</option>
                </select>
              </label>
              <label className="block text-xs font-bold">السبب (اختياري)
                <input value={banReason} maxLength={200} onChange={(e) => setBanReason(e.target.value)} className="mt-1 w-full rounded-lg border bg-transparent p-2 text-sm" placeholder="سبب الحظر" />
              </label>
              <div className="mt-5 flex gap-2">
                <button type="button" onClick={() => { props.onEmitSocket('Ban', { targetUserId: target.userId, reason: banReason.trim() || undefined, durationMinutes: banDuration }); onClose(); }} className="flex-1 rounded-lg bg-rose-600 px-3 py-2 font-bold text-white">تأكيد الحظر</button>
                <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2">إلغاء</button>
              </div>
            </> : <>
              <h2 className="mb-1 text-lg font-black">تحذير خاص لـ {targetName}</h2>
              <p className="mb-3 text-xs text-slate-500">سيصل التحذير لهذا العضو وحده ولن يظهر في رسائل الغرفة.</p>
              <textarea value={warningText} maxLength={500} onChange={(e) => setWarningText(e.target.value)} className="min-h-28 w-full rounded-lg border bg-transparent p-3 text-sm" placeholder="اكتب سبب التحذير..." />
              <div className="mt-5 flex gap-2">
                <button type="button" disabled={!warningText.trim()} onClick={() => { props.onEmitSocket('WarnUser', { targetUserId: target.userId, message: warningText.trim() }); onClose(); }} className="flex-1 rounded-lg bg-amber-500 px-3 py-2 font-bold text-white disabled:opacity-50">إرسال التحذير</button>
                <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2">إلغاء</button>
              </div>
            </>}
          </section>
        </div>
      ) : null}
      <div dir="rtl" onClick={(e) => e.stopPropagation()} style={{ top: menu.y, left: menu.x }} className="fixed w-52 rounded-lg border bg-white dark:bg-slate-800 shadow-xl py-1 text-xs">
        {target.user?.nameBadge && target.user.nameBadge !== 'NONE' && (
          <button type="button" onClick={() => { props.onShowProfile(target.userId); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-amber-500 hover:text-white flex items-center gap-2 font-bold">
            <span>👑</span><span>مشاهدة الملف الملكي</span>
          </button>
        )}
        <button type="button" onClick={() => { props.onOpenPrivateChat(target); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
          <MessageCircle className="w-3.5 h-3.5" /><span>محادثة خاصة</span>
        </button>
        <button type="button" onClick={() => { props.onMention(targetName); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
          <span>@</span><span className="truncate">{targetName}</span>
        </button>
        <button type="button" onClick={() => { props.onOpenGift({ id: target.userId, name: targetName }); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
          <span>🎁</span><span>إرسال هدية</span>
        </button>
        {canTransferToMod && (
          <button type="button" onClick={() => { props.onOpenTransfer({ id: target.userId, name: targetName }); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-amber-500 hover:text-white flex items-center gap-2 font-bold text-amber-600 dark:text-amber-400">
            <span>🪙</span><span>منح عملات للمشرف</span>
          </button>
        )}
        <button type="button" onClick={() => { props.onOpenReport({ userId: target.userId, name: targetName }); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-rose-600 hover:text-white text-rose-500 flex items-center gap-2">
          <Flag className="w-3.5 h-3.5" /><span>إبلاغ عن العضو</span>
        </button>
        <button type="button" onClick={() => { props.onToggleIgnore(target.userId); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
          <VolumeX className="w-3.5 h-3.5" /><span>{isTargetIgnored ? 'إلغاء التجاهل' : 'تجاهل'}</span>
        </button>

        {canModerateTarget && (
          <>
            <div className="my-1 border-t" />
            {hasPerm('MUTE') && (
              <button type="button" onClick={() => setActionMode('warning')} className="w-full text-right px-3 py-1.5 hover:bg-amber-500 hover:text-white flex items-center gap-2">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-500" /><span>إرسال تحذير خاص</span>
              </button>
            )}
            {hasPerm('BAN') && (
              <button type="button" onClick={() => setActionMode('ban')} className="w-full text-right px-3 py-1.5 hover:bg-rose-600 hover:text-white text-rose-600 flex items-center gap-2">
                <Ban className="w-3.5 h-3.5" /><span>حظر</span>
              </button>
            )}
            {hasPerm('MUTE') && (
              <button type="button" onClick={() => setActionMode('restriction')} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
                <VolumeX className="w-3.5 h-3.5 text-orange-500" /><span>{(target.restrictions || []).length ? 'تعديل / رفع الإيقاف' : 'إيقاف حسب النوع'}</span>
              </button>
            )}
            {hasPerm('KICK') && (
              <button type="button" onClick={() => { props.onEmitSocket('Kick', { targetUserId: target.userId }); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
                <UserX className="w-3.5 h-3.5 text-amber-600" /><span>طرد</span>
              </button>
            )}
            {hasPerm('MIC_CONTROL') && (
              <button type="button" onClick={() => { props.onEmitSocket(target.hasMic ? 'RevokeMic' : 'GrantMic', { targetUserId: target.userId }); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
                <Mic className="w-3.5 h-3.5" /><span>{target.hasMic ? 'سحب المايك' : 'إعطاء المايك'}</span>
              </button>
            )}
            {canGrantRanks && (
              <button type="button" onClick={() => { props.onOpenRankModal(target, Array.isArray(target.permissions) ? target.permissions : (DEFAULT_RANK_PERMISSIONS[target.rank] || [])); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
                <Crown className="w-3.5 h-3.5 text-purple-600" /><span>تغيير الرتبة والصلاحيات</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
