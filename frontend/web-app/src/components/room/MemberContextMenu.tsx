import { Ban, Crown, Flag, MessageCircle, Mic, UserX, VolumeX } from 'lucide-react';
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
  if (!menu) return null;

  const target = menu.participant;
  const targetName = target.user?.displayName || target.user?.username || '';
  const targetPower = RANK_INFO[target.rank]?.power ?? 0;
  const isTargetOwner = target.rank === 'OWNER' || target.userId === roomOwnerUserId;
  const canModerateTarget = isMod && !isTargetOwner && myPower > targetPower;
  const isTargetIgnored = ignoredUsers.has(target.userId);
  const canTransferToMod =
    Boolean((currentUser?.nameBadge && currentUser.nameBadge !== 'NONE') || currentUser?.globalRole === 'SUPER_ADMIN') &&
    ['OWNER', 'MASTER_ROOT', 'ROOT', 'SUPER_ADMIN', 'ADMIN'].includes(target.rank);

  return (
    <div className="fixed inset-0 z-50" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }}>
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
            {hasPerm('BAN') && (
              <button type="button" onClick={() => { const reason = prompt('سبب الحظر:') || undefined; props.onEmitSocket('Ban', { targetUserId: target.userId, reason }); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-rose-600 hover:text-white text-rose-600 flex items-center gap-2">
                <Ban className="w-3.5 h-3.5" /><span>حظر</span>
              </button>
            )}
            {hasPerm('MUTE') && (
              <button type="button" onClick={() => { props.onEmitSocket('Mute', { targetUserId: target.userId, isMuted: !target.isMuted }); onClose(); }} className="w-full text-right px-3 py-1.5 hover:bg-[#2596be] hover:text-white flex items-center gap-2">
                <VolumeX className="w-3.5 h-3.5 text-orange-500" /><span>{target.isMuted ? 'الغاء الايقاف' : 'ايقاف'}</span>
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
