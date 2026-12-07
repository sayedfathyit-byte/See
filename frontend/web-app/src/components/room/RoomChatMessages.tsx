import { Flag, LogIn, LogOut, Trash2 } from 'lucide-react';
import { API_BASE } from '../../api/client';
import { renderAvatar } from '../AvatarPickerModal';
import { renderMessageContent } from '../EmojiPicker';
import { type SmartReportTarget } from '../SmartReportModal';
import { RANK_INFO, resolveMediaUrl } from './roomConstants';

interface RoomChatMessagesProps {
  activeTab: string;
  welcomeDismissed: boolean;
  room: any;
  roomBackground?: string;
  darkMode?: boolean;
  user: any;
  messages: any[];
  participants: any[];
  ignoredUsers: Set<string>;
  entryExitAlerts: boolean;
  activePmChat: any;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  hasDeletePerm: boolean;
  onDeleteMessage: (messageId: string) => void;
  onReport: (target: SmartReportTarget) => void;
}

export function RoomChatMessages({
  activeTab,
  welcomeDismissed,
  room,
  roomBackground = '',
  darkMode = false,
  user,
  messages,
  participants,
  ignoredUsers,
  entryExitAlerts,
  activePmChat,
  messagesEndRef,
  hasDeletePerm,
  onDeleteMessage,
  onReport,
}: RoomChatMessagesProps) {
  return (
    <div
      className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-white dark:bg-slate-900 pb-2 text-sm"
      style={roomBackground ? {
        backgroundImage: `linear-gradient(rgba(${darkMode ? '3, 17, 30' : '255, 255, 255'}, .18), rgba(${darkMode ? '3, 17, 30' : '255, 255, 255'}, .18)), url("${roomBackground}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      } : undefined}
    >
      {activeTab === 'public' ? (
        <>
          {!welcomeDismissed && (
            <div className="mx-4 mt-2.5 mb-2 border border-[#a0a0a0] bg-[#f0f0f0] p-2.5 dark:border-slate-700 dark:bg-slate-800 text-center text-xs">
              <p className="font-bold text-[#2596be]">👋 أهلاً وسهلاً بك يا {user?.displayName || user?.username} في {room?.title}</p>
              {room?.welcomeMessage && <p className="font-bold whitespace-pre-line text-emerald-800 dark:text-emerald-300 mt-1">{room.welcomeMessage}</p>}
              {room?.topic && <p className="text-[#3e3e7b] dark:text-sky-200 mt-1">📢 {room.topic}</p>}
            </div>
          )}

          <ul>
            {messages.map((msg) => {
              if (msg.kind === 'system') {
                const ev = msg.event as string;
                const isJoined = ev === 'joined';
                const isLeave = ev === 'left';
                if ((isJoined || isLeave) && !entryExitAlerts) return null;
                const bgClass = isJoined ? 'bg-[#e1fbe1] dark:bg-green-500/10' : isLeave ? 'bg-[#fbe5e7] dark:bg-rose-500/10' : 'bg-[#ffffd9] dark:bg-amber-400/15';
                const labelText =
                  ev === 'joined' ? <><bdi className="font-bold">{msg.memberName}</bdi> انضم للغرفة</> :
                  ev === 'left' ? <><bdi className="font-bold">{msg.memberName}</bdi> غادر الغرفة</> :
                  ev === 'kicked' ? <><bdi className="font-bold">{msg.memberName}</bdi> طُرد من الغرفة بواسطة <bdi className="font-bold">{msg.by}</bdi></> :
                  ev === 'banned' ? <><bdi className="font-bold">{msg.memberName}</bdi> حُظر من الغرفة بواسطة <bdi className="font-bold">{msg.by}</bdi></> :
                  ev === 'muted' ? <>تم ايقاف <bdi className="font-bold">{msg.memberName}</bdi></> :
                  ev === 'unmuted' ? <>تم الغاء ايقاف <bdi className="font-bold">{msg.memberName}</bdi></> :
                  ev === 'micGiven' ? <>تم إعطاء المايك لـ <bdi className="font-bold">{msg.memberName}</bdi></> :
                  ev === 'micTaken' ? <>تم استرجاع مايك <bdi className="font-bold">{msg.memberName}</bdi></> :
                  ev === 'cleared' ? <>مسح النص للجميع <bdi className="font-bold">{msg.memberName}</bdi></> :
                  <><bdi className="font-bold">{msg.memberName}</bdi> قام بتحديث إعدادات الغرفة</>;

                return (
                  <li key={msg.id} className={`relative flex min-h-[25px] items-center justify-center border-b border-[#dbdbdb] px-10 text-[13px] ${bgClass}`}>
                    <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[#8c8c8c]" />
                    {isJoined && <LogIn className="absolute left-2.5 w-4 h-4 text-emerald-700" />}
                    {isLeave && <LogOut className="absolute left-2.5 w-4 h-4 text-rose-700" />}
                    <span>{labelText}</span>
                  </li>
                );
              }

              const senderId = msg.senderId || msg.userId || msg.sender?.id;
              if (senderId && ignoredUsers.has(senderId)) return null;
              const senderParticipant = participants.find((p) => p.userId === senderId);
              const senderAvatarIndex = senderParticipant?.user?.avatarIndex
                ?? (senderId === user?.id ? user?.avatarIndex : undefined)
                ?? msg.sender?.avatarIndex
                ?? 0;
              const senderPhotoUrl = senderParticipant?.user?.photoUrl || msg.sender?.photoUrl;
              const senderRank = senderParticipant?.rank || 'GUEST';
              const rankInfo = RANK_INFO[senderRank] || RANK_INFO.GUEST;
              const senderName = msg.sender?.displayName || msg.sender?.username || '—';
              const senderColor = senderParticipant?.isMasterGirl ? '#ec4899' : rankInfo.hex;
              const timeStr = new Date(msg.createdAt).toLocaleTimeString('ar-u-nu-latn', { hour: 'numeric', minute: '2-digit' });

              return (
                <li key={msg.id} dir="ltr" className="group flex items-stretch border-b border-[#efefef] dark:border-slate-800 hover:bg-slate-50/70">
                  <span aria-hidden className="w-1 shrink-0" style={{ backgroundColor: senderColor }} />
                  {!room?.disableAvatars && (
                    <div className="px-1.5 py-1 shrink-0 flex items-start">
                      {resolveMediaUrl(senderPhotoUrl) ? (
                        <img src={resolveMediaUrl(senderPhotoUrl)} alt="" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} className="size-8 object-cover rounded-[3px] border border-black/15" />
                      ) : (
                        <div className="size-8 rounded-[3px] border border-black/15 bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden">
                          {renderAvatar(senderAvatarIndex, 'size-7')}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 py-1 pr-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 min-w-0">
                        <bdi className="min-w-0 truncate text-[13px] font-bold" style={{ color: senderColor }}>{senderName}</bdi>
                      </div>
                      <span className="shrink-0 flex items-center gap-1">
                        {senderId !== user?.id && (
                          <button
                            type="button"
                            title="إبلاغ ذكي عن هذه الرسالة"
                            onClick={() => {
                              const targetUid = senderId;
                              const idx = messages.findIndex((x) => x.id === msg.id);
                              const ctx = messages
                                .slice(Math.max(0, idx - 5), idx)
                                .filter((x) => x.kind !== 'system' && x.text)
                                .map((x) => ({
                                  senderName: x.sender?.displayName || x.username || 'عضو',
                                  text: x.text,
                                  createdAt: x.createdAt,
                                }));
                              onReport({
                                reportedUserId: targetUid,
                                reportedName: senderName,
                                sourceType: 'PUBLIC',
                                messageText: msg.text || '📷 صورة',
                                contextMessages: ctx,
                              });
                            }}
                            className="opacity-0 group-hover:opacity-100 text-amber-600 hover:text-rose-600 p-0.5"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {(hasDeletePerm || senderId === user?.id) && (
                          <button type="button" onClick={() => onDeleteMessage(msg.id)} className="opacity-0 group-hover:opacity-100 text-rose-500 p-0.5"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                        <time className="text-[11px] text-[#7a7a7a] tabular-nums">{timeStr}</time>
                      </span>
                    </div>
                    <div className="mt-0.5 break-words">
                      {msg.imageId ? (
                        <img src={`${API_BASE}/uploads/${msg.imageId}`} alt="صورة" className="max-h-56 rounded mt-1 border" />
                      ) : (
                        <p
                          dir="auto"
                          className="min-w-0 break-words whitespace-pre-line select-text text-left leading-snug"
                          style={{
                            color: msg.style?.color || undefined,
                            fontWeight: msg.style?.bold ? 700 : 400,
                            fontStyle: msg.style?.italic ? 'italic' : undefined,
                            textDecoration: msg.style?.underline ? 'underline' : undefined,
                            fontSize: msg.style?.size ? `${msg.style.size}px` : undefined,
                          }}
                        >
                          {renderMessageContent(msg.text)}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <div className="p-3 space-y-1.5">
          {(activePmChat?.messages || []).map((m: any, idx: number) => (
            <div key={m.id} className="group flex items-center justify-between gap-2">
              <div>
                <span className="font-bold text-indigo-600 ml-1.5">{m.senderId === user?.id ? 'أنت' : activePmChat?.peerName}:</span>
                <span
                  style={{
                    color: m.style?.color || undefined,
                    fontWeight: m.style?.bold ? 700 : 400,
                    fontStyle: m.style?.italic ? 'italic' : undefined,
                    textDecoration: m.style?.underline ? 'underline' : undefined,
                    fontSize: m.style?.size ? `${m.style.size}px` : undefined,
                  }}
                >
                  {renderMessageContent(m.text)}
                </span>
              </div>
              {m.senderId !== user?.id && (
                <button
                  type="button"
                  title="إبلاغ عن رسالة الخاص"
                  onClick={() => {
                    const list = activePmChat?.messages || [];
                    const ctx = list.slice(Math.max(0, idx - 5), idx).map((x: any) => ({
                      senderName: x.senderId === user?.id ? 'أنت' : activePmChat?.peerName || 'عضو',
                      text: x.text,
                      createdAt: x.createdAt,
                    }));
                    onReport({
                      reportedUserId: m.senderId,
                      reportedName: activePmChat?.peerName || 'عضو',
                      sourceType: 'PRIVATE',
                      messageText: m.text,
                      contextMessages: ctx,
                    });
                  }}
                  className="opacity-0 group-hover:opacity-100 text-rose-500 p-0.5"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <div ref={messagesEndRef} />
    </div>
  );
}
