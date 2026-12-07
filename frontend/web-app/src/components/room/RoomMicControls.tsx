import { useRef } from 'react';
import { Hand, Volume2, VolumeX } from 'lucide-react';

interface RoomMicControlsProps {
  room: any;
  micEnabled: boolean;
  voiceConnected: boolean;
  pttMode: boolean;
  pttHolding: boolean;
  handRaised: boolean;
  speakerMuted: boolean;
  micSpeakers: Array<{ userId: string; displayName: string; micExpiresAt: string | null }>;
  micQueue: Array<{ position: number; userId: string; displayName: string }>;
  nowTick: number;
  hasMicControl: boolean;
  micRestricted: boolean;
  onToggleTalk: () => void;
  onPttHoldChange: (holding: boolean) => void;
  onTogglePttMode: () => void;
  onToggleHand: () => void;
  onToggleSpeakerMute: () => void;
  onEmitSocket: (event: string, payload: any) => void;
}

export function RoomMicControls(props: RoomMicControlsProps) {
  const pttPointerActive = useRef(false);
  const {
    room,
    micEnabled,
    voiceConnected,
    pttMode,
    pttHolding,
    handRaised,
    speakerMuted,
    micSpeakers,
    micQueue,
    nowTick,
    hasMicControl,
    micRestricted,
  } = props;
  const pushToTalkReady = pttMode && voiceConnected && micEnabled;

  const releasePushToTalk = () => {
    if (!pttPointerActive.current) return;
    pttPointerActive.current = false;
    props.onPttHoldChange(false);
  };

  return (
    <div className="border-t border-[#696969] dark:border-slate-700 bg-[#8b8b8b] dark:bg-[#1e334b] p-2 space-y-1.5">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => { if (!pushToTalkReady) void props.onToggleTalk(); }}
          onPointerDown={(event) => {
            if (!pushToTalkReady) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            pttPointerActive.current = true;
            props.onPttHoldChange(true);
          }}
          onPointerUp={releasePushToTalk}
          onPointerCancel={releasePushToTalk}
          onLostPointerCapture={releasePushToTalk}
          onContextMenu={(event) => event.preventDefault()}
          style={pttMode ? { touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' } : undefined}
          aria-pressed={pushToTalkReady ? pttHolding : micEnabled}
          title={micRestricted ? 'تم إيقاف التحدث؛ الضغط هنا يشغل الاستماع فقط' : undefined}
          className={`flex-1 h-9 rounded border font-bold text-xs flex items-center justify-center gap-1.5 ${
            micEnabled ? (pttMode ? (pttHolding ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-black') : 'bg-emerald-600 text-white') : 'bg-[#d6d6d6] dark:bg-slate-800 border-slate-500'
          }`}
        >
          <img src="/assets/talk-mic-BTJUOARZ.png" alt="" className="w-4 h-4" />
          <span>{!micEnabled ? (micRestricted ? 'استماع فقط' : 'تحدث') : pttMode ? (pttHolding ? 'جاري التحدث...' : 'اضغط للتحدث (Space)') : 'إيقاف المايك'}</span>
        </button>
        {room?.allowPushToTalk !== false && (
        <button
            type="button"
            disabled={micRestricted}
            onClick={props.onTogglePttMode}
            title="تبديل وضع اضغط للتحدث (PTT)"
            className={`h-9 px-2 rounded border text-[10px] font-bold disabled:opacity-40 ${pttMode ? 'bg-sky-700 text-white border-sky-800' : 'bg-[#d6d6d6] dark:bg-slate-800 border-slate-500'}`}
          >
            PTT
          </button>
        )}
        <button type="button" disabled={micRestricted} title={micRestricted ? 'تم إيقاف التحدث بالمايك عنك في هذه الغرفة' : 'رفع اليد'} onClick={props.onToggleHand} className={`h-9 px-2.5 rounded border disabled:opacity-40 ${handRaised ? 'bg-amber-400 text-black' : 'bg-white dark:bg-slate-800 border-slate-400'}`}>
          <Hand className="w-4 h-4" />
        </button>
        <button type="button" onClick={props.onToggleSpeakerMute} className="h-9 px-2.5 rounded border bg-white dark:bg-slate-800 border-slate-400">
          {speakerMuted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
      {(micSpeakers.length > 0 || micQueue.length > 0) && (
        <div className="text-[10px] space-y-1 pt-1 border-t border-slate-300 dark:border-slate-700">
          {micSpeakers.map((sp) => {
            const rem = sp.micExpiresAt ? Math.max(0, Math.floor((new Date(sp.micExpiresAt).getTime() - nowTick) / 1000)) : null;
            return (
              <div key={sp.userId} className="flex items-center justify-between gap-1 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                <span className="truncate font-bold text-emerald-700 dark:text-emerald-300">
                  🎙️ {sp.displayName} {rem !== null ? `(${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')})` : '(مفتوح)'}
                </span>
                {hasMicControl && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => props.onEmitSocket('ExtendMicTime', { targetUserId: sp.userId, extraSeconds: 60 })} className="px-1 rounded bg-sky-600 text-white">+60ث</button>
                    <button type="button" onClick={() => props.onEmitSocket('ToggleUnlimitedMic', { targetUserId: sp.userId })} className="px-1 rounded bg-amber-600 text-white">∞</button>
                  </div>
                )}
              </div>
            );
          })}
          {micQueue.length > 0 && (
            <div className="text-slate-600 dark:text-slate-300 truncate">
              ✋ الطابور ({micQueue.length}): {micQueue.map((q) => `${q.position}. ${q.displayName}`).join(' ، ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
