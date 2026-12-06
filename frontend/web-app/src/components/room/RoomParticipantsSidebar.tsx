import {
  Lock,
  Unlock,
  UserX,
  MessageCircle,
  Hand,
  VolumeX,
  Megaphone,
  BarChart3,
  Mic,
  MicOff,
} from 'lucide-react';
import { renderAvatar } from '../AvatarPickerModal';
import { getFlagUrl } from '../../data/flags';
import { RANK_INFO, resolveMediaUrl } from './roomConstants';
import { RoomMicControls } from './RoomMicControls';

interface RoomParticipantsSidebarProps {
  room: any;
  user: any;
  participants: any[];
  sortedParticipants: any[];
  selectedUserId: string | null;
  selectedParticipant: any;
  ignoredUsers: Set<string>;
  mobileMembersOpen: boolean;
  panelWidth: number;
  myStatus: 'online' | 'busy' | 'away' | 'on_phone';
  micEnabled: boolean;
  voiceConnected: boolean;
  pttMode: boolean;
  pttHolding: boolean;
  handRaised: boolean;
  speakerMuted: boolean;
  micSpeakers: Array<{ userId: string; displayName: string; micExpiresAt: string | null }>;
  micQueue: Array<{ position: number; userId: string; displayName: string }>;
  micRestricted: boolean;
  activeSpeakerIds: Set<string>;
  nowTick: number;
  pendingReportsCount: number;
  hasPerm: (perm: string) => boolean;
  onSelectUser: (userId: string) => void;
  onOpenMenu: (participant: any, x: number, y: number) => void;
  onOpenPrivateChat: (participant: any) => void;
  onChangeStatus: (status: 'online' | 'busy' | 'away' | 'on_phone') => void;
  onToggleTalk: () => void;
  onPttHoldChange: (holding: boolean) => void;
  onTogglePttMode: () => void;
  onToggleHand: () => void;
  onToggleSpeakerMute: () => void;
  onOpenVoteModal: () => void;
  onOpenBroadcastModal: () => void;
  onOpenManagementModal: () => void;
  onEmitSocket: (event: string, payload: any) => void;
}

export function RoomParticipantsSidebar(props: RoomParticipantsSidebarProps) {
  const {
    room,
    user,
    participants,
    sortedParticipants,
    selectedUserId,
    selectedParticipant,
    ignoredUsers,
    mobileMembersOpen,
    panelWidth,
    myStatus,
    micEnabled,
    voiceConnected,
    pttMode,
    pttHolding,
    handRaised,
    speakerMuted,
    micSpeakers,
    micQueue,
    micRestricted,
    activeSpeakerIds,
    nowTick,
    pendingReportsCount,
    hasPerm,
  } = props;

  return (
    <aside
      className={`lg-panel flex min-w-0 shrink-0 flex-col overflow-hidden z-40 ${
        mobileMembersOpen ? 'fixed top-12 bottom-0 left-0 w-[88%] max-w-[340px] shadow-2xl' : 'hidden lg:flex'
      }`}
      style={{ width: mobileMembersOpen ? undefined : panelWidth, borderColor: room?.borderColor || undefined }}
      dir="rtl"
    >
      <div dir="ltr" className="lg-head flex shrink-0 items-center justify-between px-2 text-xs">
        <span className="font-bold">المتواجدون ({participants.length})</span>
        <div className="flex items-center gap-1">
          {selectedParticipant && selectedParticipant.userId !== user?.id && (
            <>
              <button type="button" onClick={() => props.onOpenPrivateChat(selectedParticipant)} className="p-1 rounded hover:bg-black/10"><MessageCircle className="w-3.5 h-3.5 text-blue-600" /></button>
              {hasPerm('MIC_CONTROL') && (
                <button type="button" onClick={() => props.onEmitSocket(selectedParticipant.hasMic ? 'RevokeMic' : 'GrantMic', { targetUserId: selectedParticipant.userId })} className="p-1 rounded hover:bg-black/10">
                  {selectedParticipant.hasMic ? <MicOff className="w-3.5 h-3.5 text-amber-600" /> : <Mic className="w-3.5 h-3.5 text-emerald-600" />}
                </button>
              )}
              {hasPerm('MUTE') && (
                <button type="button" onClick={() => props.onEmitSocket('Mute', { targetUserId: selectedParticipant.userId, isMuted: !selectedParticipant.isMuted })} className="p-1 rounded hover:bg-black/10"><VolumeX className="w-3.5 h-3.5 text-orange-600" /></button>
              )}
              {hasPerm('KICK') && (
                <button type="button" onClick={() => props.onEmitSocket('Kick', { targetUserId: selectedParticipant.userId })} className="p-1 rounded hover:bg-black/10"><UserX className="w-3.5 h-3.5 text-amber-600" /></button>
              )}
            </>
          )}
          {hasPerm('VOTE_CONTROL') && (
            <button type="button" onClick={props.onOpenVoteModal} title="تصويت" className="p-1 rounded hover:bg-black/10"><BarChart3 className="w-3.5 h-3.5 text-indigo-600" /></button>
          )}
          {hasPerm('BROADCAST') && (
            <button type="button" onClick={props.onOpenBroadcastModal} title="إذاعة" className="p-1 rounded hover:bg-black/10"><Megaphone className="w-3.5 h-3.5 text-cyan-600" /></button>
          )}
          {hasPerm('LOCK_ROOM') && (
            <button type="button" onClick={() => props.onEmitSocket(room?.isLocked ? 'UnlockRoom' : 'LockRoom', {})} className="p-1 rounded hover:bg-black/10">
              {room?.isLocked ? <Unlock className="w-3.5 h-3.5 text-emerald-600" /> : <Lock className="w-3.5 h-3.5 text-slate-600" />}
            </button>
          )}
          {hasPerm('MANAGE_ROOM') && (
            <button type="button" onClick={props.onOpenManagementModal} title="لوحة إدارة الغرفة" className="relative p-1 rounded hover:bg-black/10">
              <img src="/assets/management-DhEVuJPs.png" alt="إدارة" className="w-3.5 h-3.5 object-contain" />
              {pendingReportsCount > 0 && <span className="absolute -top-1 -right-1 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold">{pendingReportsCount}</span>}
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900 text-xs">
        <div className="flex items-center justify-between h-[30px] px-2 border-b border-[#dcdcdc] dark:border-slate-700 bg-[#f6f7f9] dark:bg-slate-800/80">
          <div className="flex items-center gap-1.5 min-w-0">
            {renderAvatar(user?.avatarIndex ?? 0, 'size-5 shrink-0')}
            <select
              value={myStatus}
              onChange={(e) => props.onChangeStatus(e.target.value as any)}
              className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
            >
              <option value="online">أنا (متاح)</option>
              <option value="away">أنا (بالخارج ⏰)</option>
              <option value="busy">أنا (مشغول 💤)</option>
              <option value="on_phone">أنا (في مكالمة 📞)</option>
            </select>
          </div>
          <span className="text-[10px] text-slate-500">{participants.length}</span>
        </div>

        {sortedParticipants.map((p) => {
          const rankInfo = RANK_INFO[p.rank] || RANK_INFO.GUEST;
          const isSelected = selectedUserId === p.userId;
          const isIgnored = ignoredUsers.has(p.userId);
          const isRoyal = p.user?.nameBadge === 'ROYAL';
          const hasProfile = Boolean(p.user?.nameBadge && p.user.nameBadge !== 'NONE');
          const effectiveColor = p.isMasterGirl ? '#ec4899' : rankInfo.hex;
          const bannerSrc = resolveMediaUrl(p.user?.bannerUrl);
          const photoSrc = resolveMediaUrl(p.user?.photoUrl);
          const handleOpenMenu = (e: React.MouseEvent) => {
            e.preventDefault();
            props.onSelectUser(p.userId);
            if (p.userId !== user?.id) {
              props.onOpenMenu(p, Math.min(e.clientX, window.innerWidth - 220), Math.min(e.clientY, window.innerHeight - 360));
            }
          };

          return (
            <div
              key={p.userId}
              onClick={handleOpenMenu}
              onContextMenu={handleOpenMenu}
              onDoubleClick={() => props.onOpenPrivateChat(p)}
              className={`relative flex items-center justify-between overflow-hidden ${isRoyal ? 'h-[48px]' : 'h-[34px]'} px-2 border-b border-[#efefef] dark:border-slate-800 cursor-pointer select-none ${
                p.hasMic ? 'bg-[#e3f5e1] dark:bg-emerald-900/25' : isSelected ? 'bg-[#2596be]/20 font-bold' : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
              } ${isIgnored ? 'opacity-60' : ''}`}
              style={{
                borderRight: `3px solid ${effectiveColor}`,
                ...(hasProfile && bannerSrc
                  ? { backgroundImage: `linear-gradient(to left, rgba(255,255,255,0.92), rgba(255,255,255,0.55)), url(${bannerSrc})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                  : {}),
              }}
            >
              <div className="relative z-10 flex items-center gap-2 min-w-0 flex-1">
                {!room?.disableAvatars && (
                  <div className="relative shrink-0">
                    {photoSrc ? (
                      <img src={photoSrc} alt="" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} className={`${isRoyal ? 'size-[40px]' : 'size-[28px]'} object-cover rounded-[3px] border border-black/15`} />
                    ) : (
                      <div className={`${isRoyal ? 'size-[40px]' : 'size-[28px]'} rounded-[3px] border border-black/15 bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden`}>
                        {renderAvatar(p.user?.avatarIndex ?? 0, isRoyal ? 'size-[36px]' : 'size-[24px]')}
                      </div>
                    )}
                    {p.pmPrivacy === 'NONE' ? (
                      <span className="absolute -bottom-0.5 -left-0.5 size-3.5 rounded-full bg-rose-600 text-white text-[8px] flex items-center justify-center border border-white">⛔</span>
                    ) : p.status === 'away' ? (
                      <span className="absolute -bottom-0.5 -left-0.5 size-3.5 rounded-full bg-amber-400 text-black text-[8px] flex items-center justify-center border border-white">⏰</span>
                    ) : p.status === 'busy' ? (
                      <span className="absolute -bottom-0.5 -left-0.5 size-3.5 rounded-full bg-purple-600 text-white text-[7px] font-bold flex items-center justify-center border border-white">zz</span>
                    ) : p.isMuted ? (
                      <span className="absolute -bottom-0.5 -left-0.5 size-3.5 rounded-full bg-slate-700 text-white text-[8px] flex items-center justify-center border border-white">🔇</span>
                    ) : null}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="truncate font-bold text-[13px]" style={{ color: effectiveColor }}>
                      {p.user?.displayName || p.user?.username}
                    </span>
                    {p.isMuted && <span className="text-[9px] text-rose-500">(مكتوم)</span>}
                  </div>
                  {isRoyal && (p.user?.bio || p.user?.mood) && (
                    <p className="truncate text-[10px] text-slate-600 dark:text-slate-300 leading-tight">{p.user.bio || p.user.mood}</p>
                  )}
                </div>
              </div>
              <div className="relative z-10 flex items-center gap-1 shrink-0">
                {isRoyal && <span className="inline-flex items-center justify-center w-5 h-5 rounded-b-md bg-amber-400 text-white text-[11px] border border-amber-500">👑</span>}
                {p.user?.countryCode && getFlagUrl(p.user.countryCode) && <img src={getFlagUrl(p.user.countryCode)} alt="" className="w-4 h-3 object-cover rounded-[2px]" />}
                {p.handRaised && <Hand className="w-3.5 h-3.5 text-amber-500" />}
                {p.hasMic && (
                  <span className={`inline-flex items-center gap-0.5 px-1 rounded ${activeSpeakerIds.has(p.userId) ? 'ring-2 ring-emerald-400 bg-emerald-500/20 animate-pulse' : ''}`}>
                    <img src="/assets/mic-h9fuygs0.png" alt="Mic" className="w-3.5 h-3.5" />
                    {p.micExpiresAt && (() => {
                      const rem = Math.max(0, Math.floor((new Date(p.micExpiresAt).getTime() - nowTick) / 1000));
                      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
                      const ss = String(rem % 60).padStart(2, '0');
                      return <span className={`text-[9px] font-mono font-bold ${rem <= 15 ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-300'}`}>{mm}:{ss}</span>;
                    })()}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mic Controls */}
      <RoomMicControls
        room={room}
        micEnabled={micEnabled}
        voiceConnected={voiceConnected}
        pttMode={pttMode}
        pttHolding={pttHolding}
        handRaised={handRaised}
        speakerMuted={speakerMuted}
        micSpeakers={micSpeakers}
        micQueue={micQueue}
        nowTick={nowTick}
        micRestricted={micRestricted}
        hasMicControl={hasPerm('MIC_CONTROL')}
        onToggleTalk={props.onToggleTalk}
        onPttHoldChange={props.onPttHoldChange}
        onTogglePttMode={props.onTogglePttMode}
        onToggleHand={props.onToggleHand}
        onToggleSpeakerMute={props.onToggleSpeakerMute}
        onEmitSocket={props.onEmitSocket}
      />
      <div className="lg-logo flex items-center justify-center font-extrabold text-[#2596be] text-lg">SEEChat</div>
    </aside>
  );
}
