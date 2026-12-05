import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Room as LiveKitRoom, RoomEvent, createLocalAudioTrack, type LocalAudioTrack } from 'livekit-client';
import { api, API_BASE, WS_URL, getDeviceId } from '../api/client';
import { DEFAULT_RANK_PERMISSIONS } from '../data/permissions';
import { useAuth } from '../context/AuthContext';
import {
  X,
  Bold,
  Italic,
  Underline,
  Volume2,
  Smile,
  SlidersHorizontal,
  Users,
  MessageSquare,
  Menu,
  Radio,
} from 'lucide-react';
import { EmojiPicker } from '../components/EmojiPicker';
import { RoomManagementModal } from '../components/RoomManagementModal';
import { ProfileModal } from '../components/ProfileModal';
import { UserSettingsModal, loadUserSettings, type UserChatSettings } from '../components/UserSettingsModal';
import GiftPickerModal from '../components/GiftPickerModal';
import GiftComboStack from '../components/gifts/GiftComboStack';
import GiftStageOverlay from '../components/gifts/GiftStageOverlay';
import { GiftAnimatedIcon } from '../components/gifts/GiftAnimatedIcon';
import { FriendsModal } from '../components/FriendsModal';
import { SmartReportModal, type SmartReportTarget } from '../components/SmartReportModal';
import { alerts } from '../utils/soundAlerts';
import { applyLanguage } from '../data/i18n';
import { RANK_INFO } from '../components/room/roomConstants';
import { RoomParticipantsSidebar } from '../components/room/RoomParticipantsSidebar';
import { RoomChatMessages } from '../components/room/RoomChatMessages';
import { MemberContextMenu } from '../components/room/MemberContextMenu';
import { BroadcastModal, CoinTransferModal, RankModal, VoteModal } from '../components/room/RoomModals';

export default function RoomPage() {
  const { id: roomId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, token, loading } = useAuth();
  const roomPassword = (location.state as any)?.roomPassword;

  const [room, setRoom] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [joining, setJoining] = useState(true);
  const [reconnecting, setReconnecting] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [textColor, setTextColor] = useState('#000000');
  const [fontSize, setFontSize] = useState(14);
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [showSmileys, setShowSmileys] = useState(false);
  const [paused, setPaused] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [myStatus, setMyStatus] = useState<'online' | 'busy' | 'away' | 'on_phone'>('online');
  const [error, setError] = useState('');
  const [panelWidth, setPanelWidth] = useState(292);
  const [mobileMembersOpen, setMobileMembersOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [voiceConnected, setVoiceConnected] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const lkRoomRef = useRef<LiveKitRoom | null>(null);

  const [pmChats, setPmChats] = useState<Array<{ peerId: string; peerName: string; messages: any[]; unread?: number }>>([]);
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [giftReceiver, setGiftReceiver] = useState<{ id: string; name: string } | null>(null);
  const [balance, setBalance] = useState(0);
  const [giftOverlay, setGiftOverlay] = useState<{ icon: string; lottieUrl?: string | null; from: string; to: string } | null>(null);
  const [lastGift, setLastGift] = useState<any>(null);
  const [transferTarget, setTransferTarget] = useState<{ id: string; name: string } | null>(null);

  const [micSpeakers, setMicSpeakers] = useState<Array<{ userId: string; displayName: string; micExpiresAt: string | null }>>([]);
  const [micQueue, setMicQueue] = useState<Array<{ position: number; userId: string; displayName: string }>>([]);
  const [activeSpeakerIds, setActiveSpeakerIds] = useState<Set<string>>(() => new Set());
  const [pttMode, setPttMode] = useState(false);
  const [pttHolding, setPttHolding] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const [ambientMuted, setAmbientMuted] = useState(false);
  const [ambientVolume, setAmbientVolume] = useState(() => {
    const v = Number(localStorage.getItem('seechat:ambientVol'));
    return Number.isFinite(v) ? v : 0.35;
  });

  const [showFriends, setShowFriends] = useState(false);
  const [friendRequestsCount, setFriendRequestsCount] = useState(0);
  const [reportTarget, setReportTarget] = useState<SmartReportTarget | null>(null);
  const [pendingReportsCount, setPendingReportsCount] = useState(0);

  const localAudioTrackRef = useRef<LocalAudioTrack | null>(null);
  const ambientAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const t = localStorage.getItem('seechat_token')
    if (!t) return
    api.get('/gifts/balance').then((r) => setBalance(r.data.coinsBalance)).catch(() => {})
  }, [])
  const [activeTab, setActiveTab] = useState<'public' | string>('public');

  const [activeVote, setActiveVote] = useState<any>(null);
  const [showVoteModal, setShowVoteModal] = useState(false);

  const [broadcastBanner, setBroadcastBanner] = useState<{ senderName: string; message: string } | null>(null);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);

  const [rankTarget, setRankTarget] = useState<any>(null);
  const [rankChoice, setRankChoice] = useState('MEMBER');
  const [rankCustomPerms, setRankCustomPerms] = useState<string[]>([]);
  const [showManagementModal, setShowManagementModal] = useState(false);
  const [memberMenu, setMemberMenu] = useState<{ participant: any; x: number; y: number } | null>(null);
  const [ignoredUsers, setIgnoredUsers] = useState<Set<string>>(() => new Set());
  const [showProfileUserId, setShowProfileUserId] = useState<string | null>(null);
  const [userSettings, setUserSettings] = useState<UserChatSettings>(loadUserSettings);
  const [showUserSettings, setShowUserSettings] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const participantsRef = useRef<any[]>([]);
  const lastSysEventRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const userSettingsRef = useRef<UserChatSettings>(userSettings);
  const micEnabledRef = useRef(micEnabled);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    userSettingsRef.current = userSettings;
    applyLanguage(userSettings.language);
  }, [userSettings]);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    const iv = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    const el = ambientAudioRef.current;
    if (!el) return;
    el.volume = ambientMuted ? 0 : ambientVolume;
    if (room?.isAmbientPlaying && room?.ambientAudioUrl) {
      if (el.src !== room.ambientAudioUrl) el.src = room.ambientAudioUrl;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [room?.isAmbientPlaying, room?.ambientAudioUrl, ambientMuted, ambientVolume]);

  useEffect(() => {
    if (!pttMode || !voiceConnected || !micEnabled || !localAudioTrackRef.current) return;
    localAudioTrackRef.current.mute().catch(() => {});
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      e.preventDefault();
      setPttHolding(true);
      localAudioTrackRef.current?.unmute().catch(() => {});
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      setPttHolding(false);
      localAudioTrackRef.current?.mute().catch(() => {});
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [pttMode, voiceConnected, micEnabled]);

  const myParticipant = participants.find((p) => p.userId === user?.id);
  const myRank = myParticipant?.rank || 'GUEST';
  const myPower = RANK_INFO[myRank]?.power ?? 0;
  const myPermissions: string[] = Array.isArray(myParticipant?.permissions)
    ? myParticipant.permissions
    : DEFAULT_RANK_PERMISSIONS[myRank] || [];
  const hasPerm = (perm: string) => myRank === 'OWNER' || myPermissions.includes(perm);
  const isMod = myRank === 'OWNER' || myPermissions.length > 0;
  const canGrantRanks = hasPerm('GRANT_RANK');

  useEffect(() => {
    if (!paused) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, paused, activeTab]);

  useEffect(() => {
    const activeToken = token || localStorage.getItem('seechat_token');
    if (!roomId) {
      navigate('/');
      return;
    }
    if (!activeToken && !loading) {
      navigate('/');
      return;
    }
    if (!activeToken) return;

    Promise.all([api.get(`/rooms/${roomId}`), api.get(`/rooms/${roomId}/participants`)])
      .then(([roomRes, partRes]) => {
        setRoom(roomRes.data);
        setParticipants(partRes.data);
        setJoining(false);
      })
      .catch((err: any) => setError(err.response?.data?.message || 'تعذر تحميل الغرفة'));

    const pushSystemEvent = (
      event: 'joined' | 'left' | 'kicked' | 'banned' | 'muted' | 'unmuted' | 'micGiven' | 'micTaken' | 'cleared' | 'settingsUpdated',
      memberName: string,
      by?: string,
    ) => {
      const dedupKey = `${event}:${memberName}:${by || ''}`;
      const now = Date.now();
      if (lastSysEventRef.current.key === dedupKey && now - lastSysEventRef.current.ts < 1500) return;
      lastSysEventRef.current = { key: dedupKey, ts: now };
      setMessages((prev) => [
        ...prev,
        { id: `sys-${now}-${Math.random().toString(36).slice(2, 7)}`, kind: 'system', event, memberName, by: by || '', createdAt: new Date().toISOString() },
      ]);
    };

    const socket = io(WS_URL, {
      auth: { token: activeToken, deviceId: getDeviceId() },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setReconnecting(false);
      socket.emit('JoinRoom', { roomId, password: roomPassword });
      socket.emit('SetPmPrivacy', { roomId, pmPrivacy: userSettings.pmPrivacy });
    });

    socket.on('disconnect', () => {
      setReconnecting(true);
    });

    socket.on('RoomError', (p: { message: string }) => setError(p.message));
    socket.on('Error', (p: { message: string }) => alert(p.message));

    socket.on('RoomJoined', ({ participant }: any) => {
      setParticipants((prev) => (prev.some((x) => x.userId === participant.userId) ? prev.map((x) => (x.userId === participant.userId ? participant : x)) : [...prev, participant]));
      setJoining(false);
    });

    const canPlaySound = (kind: 'join' | 'leave' | 'mention' | 'pm' | 'gift') => {
      const s = userSettingsRef.current;
      if (s.muteSoundAlerts) return false;
      if (s.muteSoundWhileTalking && micEnabledRef.current) return false;
      if (kind === 'mention' && s.muteMentionAlerts) return false;
      if (kind === 'pm' && s.mutePmAlerts) return false;
      if (kind === 'gift' && !s.giftEffectsEnabled) return false;
      return true;
    };

    socket.on('ParticipantJoined', ({ participant }: any) => {
      setParticipants((prev) => (prev.some((x) => x.userId === participant.userId) ? prev.map((x) => (x.userId === participant.userId ? participant : x)) : [...prev, participant]));
      const name = participant.user?.displayName || participant.user?.username;
      if (name && participant.userId !== user?.id) {
        pushSystemEvent('joined', name);
        if (userSettingsRef.current.entryExitAlerts && canPlaySound('join')) alerts.join();
      }
    });

    socket.on('ParticipantLeft', ({ userId }: any) => {
      const left = participantsRef.current.find((p) => p.userId === userId);
      const name = left?.user?.displayName || left?.user?.username;
      setParticipants((prev) => prev.filter((p) => p.userId !== userId));
      if (name) {
        pushSystemEvent('left', name);
        if (userSettingsRef.current.entryExitAlerts && canPlaySound('leave')) alerts.leave();
      }
    });

    socket.on('RoomMessage', (msg: any) => {
      setMessages((prev) => [...prev, msg].slice(-150));
      const myName = user?.displayName || user?.username;
      if (msg.userId !== user?.id && myName && typeof msg.text === 'string' && msg.text.includes(`@${myName}`)) {
        if (canPlaySound('mention')) alerts.mention();
      }
    });
    socket.on('MessageDeleted', ({ messageId }: any) => setMessages((prev) => prev.filter((m) => m.id !== messageId)));

    socket.on('PrivateMessage', (msg: any) => {
      const peerId = msg.senderId === user?.id ? msg.receiverId : msg.senderId;
      const peerName = msg.sender?.displayName || msg.sender?.username || 'محادثة خاصة';
      if (msg.senderId !== user?.id && canPlaySound('pm')) alerts.pm();
      setPmChats((prev) => {
        const existing = prev.find((c) => c.peerId === peerId);
        const addUnread = msg.senderId !== user?.id ? 1 : 0;
        return existing
          ? prev.map((c) => (c.peerId === peerId ? { ...c, messages: [...c.messages, msg], unread: (c.unread || 0) + addUnread } : c))
          : [...prev, { peerId, peerName, messages: [msg], unread: addUnread }];
      });
    });

    socket.on('ParticipantTyping', ({ displayName, isTyping }: any) => {
      setTypingUsers((prev) => (isTyping ? Array.from(new Set([...prev, displayName])) : prev.filter((n) => n !== displayName)));
    });
    socket.on('HandRaised', ({ userId }: any) => setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, handRaised: true } : p))));
    socket.on('HandLowered', ({ userId }: any) => setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, handRaised: false } : p))));

    socket.on('MicGranted', ({ userId, byName, micExpiresAt }: any) => {
      const target = participantsRef.current.find((p) => p.userId === userId);
      const name = target?.user?.displayName || target?.user?.username;
      setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, hasMic: true, handRaised: false, micExpiresAt: micExpiresAt || null } : p)));
      if (userId === user?.id) setHandRaised(false);
      if (name) pushSystemEvent('micGiven', name, byName);
    });

    socket.on('MicRevoked', ({ userId, byName }: any) => {
      const target = participantsRef.current.find((p) => p.userId === userId);
      const name = target?.user?.displayName || target?.user?.username;
      setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, hasMic: false, micExpiresAt: null } : p)));
      if (userId === user?.id && localAudioTrackRef.current) {
        localAudioTrackRef.current.mute().catch(() => {});
        setMicEnabled(false);
      }
      if (name) pushSystemEvent('micTaken', name, byName);
    });

    socket.on('MicTimeUpdated', ({ userId, micExpiresAt }: any) => {
      setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, micExpiresAt: micExpiresAt || null } : p)));
      setMicSpeakers((prev) => prev.map((s) => (s.userId === userId ? { ...s, micExpiresAt: micExpiresAt || null } : s)));
    });

    socket.on('MicQueueUpdated', ({ speakers, queue }: any) => {
      setMicSpeakers(speakers || []);
      setMicQueue(queue || []);
    });

    socket.on('RoomAmbientUpdated', ({ ambientAudioUrl, ambientAudioTitle, isAmbientPlaying }: any) => {
      setRoom((r: any) => (r ? { ...r, ambientAudioUrl, ambientAudioTitle, isAmbientPlaying } : r));
    });

    socket.on('NewRoomReport', () => {
      setPendingReportsCount((c) => c + 1);
      if (canPlaySound('mention')) alerts.mention();
    });

    socket.on('FriendRequestReceived', ({ fromUser }: any) => {
      setFriendRequestsCount((c) => c + 1);
      pushSystemEvent('settingsUpdated', `${fromUser?.displayName || 'عضو'} أرسل لك طلب صداقة`);
    });

    socket.on('FriendRequestAccepted', ({ byName }: any) => {
      pushSystemEvent('settingsUpdated', `${byName || 'عضو'} قبل طلب الصداقة`);
    });

    socket.on('CoinsTransferred', ({ senderName, receiverName, amount }: any) => {
      pushSystemEvent('gifted' as any, `${senderName} منح ${receiverName} ${amount} عملة 🪙`);
    });

    socket.on('MicsCleared', () => setParticipants((prev) => prev.map((p) => ({ ...p, hasMic: false }))));
    socket.on('ParticipantMuted', ({ userId, isMuted, byName }: any) => {
      const target = participantsRef.current.find((p) => p.userId === userId);
      const name = target?.user?.displayName || target?.user?.username;
      setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, isMuted } : p)));
      if (name) pushSystemEvent(isMuted ? 'muted' : 'unmuted', name, byName);
    });

    socket.on('Kicked', ({ byName }: any = {}) => {
      socket.disconnect();
      alert(`لقد تم طردك من الغرفة${byName ? ' بواسطة ' + byName : ''}`);
      navigate('/', { replace: true });
    });

    socket.on('ParticipantKicked', ({ userId, byName }: any) => {
      if (userId === user?.id) {
        socket.disconnect();
        alert(`لقد تم طردك من الغرفة${byName ? ' بواسطة ' + byName : ''}`);
        navigate('/', { replace: true });
      } else {
        const target = participantsRef.current.find((p) => p.userId === userId);
        const name = target?.user?.displayName || target?.user?.username;
        setParticipants((prev) => prev.filter((p) => p.userId !== userId));
        if (name) pushSystemEvent('kicked', name, byName || 'الإدارة');
      }
    });

    socket.on('ParticipantBanned', ({ userId, reason, byName }: any) => {
      if (userId === user?.id) {
        socket.disconnect();
        alert(`لقد تم حظرك من الغرفة${reason ? ': ' + reason : ''}`);
        navigate('/', { replace: true });
      } else {
        const target = participantsRef.current.find((p) => p.userId === userId);
        const name = target?.user?.displayName || target?.user?.username;
        setParticipants((prev) => prev.filter((p) => p.userId !== userId));
        if (name) pushSystemEvent('banned', name, byName || 'الإدارة');
      }
    });

    socket.on('RankUpdated', ({ userId, rank, permissions }: any) =>
      setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, rank, ...(permissions ? { permissions } : {}) } : p))),
    );
    socket.on('ParticipantStatusUpdated', ({ userId, status }: any) => setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, status } : p))));
    socket.on('ParticipantPmPrivacyUpdated', ({ userId, pmPrivacy }: any) => setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, pmPrivacy } : p))));
    socket.on('VoteStarted', (vote: any) => setActiveVote(vote));
    socket.on('VoteUpdated', (vote: any) => setActiveVote(vote));
    socket.on('VoteCancelled', () => setActiveVote(null));
    socket.on('SystemBroadcast', (payload: { senderName: string; message: string }) => setBroadcastBanner(payload));
    socket.on('ChatCleared', ({ byName }: any = {}) => {
      setMessages([]);
      setWelcomeDismissed(true);
      if (byName) pushSystemEvent('cleared', byName);
    });
    socket.on('GiftReceived', (payload: any) => {
      const byName = payload?.sender?.username || payload?.byName;
      const toName = payload?.receiver?.username || payload?.toName;
      const giftName = payload?.gift?.name || payload?.giftName;
      const quantity = payload?.quantity || 1;
      const note = payload?.note;
      pushSystemEvent('gifted' as any, `${byName} → ${toName}: ${giftName} x${quantity}${note ? ' (' + note + ')' : ''}`);
      if (userSettingsRef.current.giftEffectsEnabled) {
        alerts.gift();
        setGiftOverlay({ icon: payload?.gift?.icon || '🎁', lottieUrl: payload?.gift?.lottieUrl || null, from: byName, to: toName });
        setTimeout(() => setGiftOverlay(null), 3000);
        setLastGift(payload);
      }
    });
    socket.on('WalletUpdated', ({ newBalance }: any) => {
      setBalance(newBalance);
    });
    socket.on('RoomLocked', () => setRoom((r: any) => (r ? { ...r, isLocked: true } : r)));
    socket.on('RoomUnlocked', () => setRoom((r: any) => (r ? { ...r, isLocked: false } : r)));
    socket.on('RoomSettingsUpdated', ({ byName }: any = {}) => {
      api.get(`/rooms/${roomId}`).then((res) => {
        setRoom(res.data);
        setWelcomeDismissed(false);
      });
      if (byName) pushSystemEvent('settingsUpdated', byName);
    });

    const handleBeforeUnload = () => {
      try { socket.emit('LeaveRoom', { roomId }) } catch {}
    }
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      socket.emit('LeaveRoom', { roomId });
      socket.disconnect();
      if (lkRoomRef.current) lkRoomRef.current.disconnect();
    };
  }, [roomId, token]);

  const canUseRoomPermission = (perm?: string) => {
    if (!perm || perm === 'EVERYONE') return true;
    if (perm === 'MEMBERS_ONLY') return myPower >= 20;
    if (perm === 'ADMINS_ONLY') return myPower >= 40;
    return true;
  };

  const toggleTalk = async () => {
    if (!canUseRoomPermission(room?.whoCanSpeak)) {
      alert('التحدث بالمايك مقيد في إعدادات هذه الغرفة');
      return;
    }
    if (myParticipant?.isMuted) {
      alert('أنت مكتوم حالياً');
      return;
    }
    if (!voiceConnected) {
      try {
        const { data } = await api.get(`/rooms/${roomId}/voice/token`);
        const lkRoom = new LiveKitRoom();
        lkRoom.on(RoomEvent.TrackSubscribed, (track) => {
          if (track.kind === 'audio') {
            const el = track.attach();
            el.muted = speakerMuted;
            document.body.appendChild(el);
          }
        });
        lkRoom.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
          setActiveSpeakerIds(new Set(speakers.map((s) => s.identity)));
        });
        await lkRoom.connect(data.url, data.token);
        const audioTrack = await createLocalAudioTrack({
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        });
        await lkRoom.localParticipant.publishTrack(audioTrack);
        if (pttMode) await audioTrack.mute();
        localAudioTrackRef.current = audioTrack;
        lkRoomRef.current = lkRoom;
        setVoiceConnected(true);
        setMicEnabled(true);
        socketRef.current?.emit('GrantMic', { roomId });
      } catch {
        alert('تعذر الاتصال بخادم الصوت');
      }
      return;
    }
    if (lkRoomRef.current) {
      const next = !micEnabled;
      if (localAudioTrackRef.current) {
        if (next && !pttMode) await localAudioTrackRef.current.unmute();
        else await localAudioTrackRef.current.mute();
      } else {
        await lkRoomRef.current.localParticipant.setMicrophoneEnabled(next);
      }
      setMicEnabled(next);
      socketRef.current?.emit(next ? 'GrantMic' : 'RevokeMic', { roomId });
    }
  };

  const toggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    socketRef.current?.emit(next ? 'RaiseHand' : 'LowerHand', { roomId });
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (myParticipant?.isMuted && activeTab === 'public') {
      alert('أنت مكتوم حالياً');
      return;
    }
    if (!text.trim() || !socketRef.current) return;
    if (activeTab === 'public') {
      socketRef.current.emit('SendMessage', {
        roomId,
        text: text.trim(),
        style: { color: textColor, bold: isBold, italic: isItalic, underline: isUnderline, size: fontSize },
      });
      socketRef.current.emit('SetTyping', { roomId, isTyping: false });
    } else {
      socketRef.current.emit('SendPrivateMessage', { receiverId: activeTab, text: text.trim() });
    }
    setText('');
    setShowSmileys(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const { data } = await api.post('/uploads/chat-image', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      socketRef.current?.emit('SendMessage', { roomId, text: '📷 صورة', imageId: data.imageId });
    } catch {
      alert('فشل رفع الصورة');
    }
  };

  const openPrivateChat = (p: any) => {
    if (p.userId === user?.id) return;
    if (!canUseRoomPermission(room?.whoCanSendPm)) {
      alert('المحادثات الخاصة مقيدة في إعدادات هذه الغرفة');
      return;
    }
    setPmChats((prev) =>
      prev.some((c) => c.peerId === p.userId)
        ? prev.map((c) => (c.peerId === p.userId ? { ...c, unread: 0 } : c))
        : [...prev, { peerId: p.userId, peerName: p.user?.displayName || p.user?.username, messages: [], unread: 0 }],
    );
    setActiveTab(p.userId);
    setMobileMembersOpen(false);
  };

  const sortedParticipants = [...participants].sort((a, b) => (RANK_INFO[b.rank]?.power ?? 0) - (RANK_INFO[a.rank]?.power ?? 0));
  const selectedParticipant = participants.find((p) => p.userId === selectedUserId);
  const activePmChat = pmChats.find((c) => c.peerId === activeTab);

  if (error) {
    return (
      <div className="min-h-screen bg-[#e5e7e6] dark:bg-[#03111e] flex flex-col items-center justify-center p-4 text-center">
        <p className="text-rose-600 text-lg font-bold mb-4">{error}</p>
        <button onClick={() => navigate('/')} className="px-5 py-2 rounded bg-[#2596be] text-white font-bold text-sm">العودة لقائمة الغرف</button>
      </div>
    );
  }

  return (
    <>
      {reconnecting && (
        <div className="fixed top-0 left-0 right-0 z-[998] bg-amber-500 text-white text-center text-sm py-1.5 font-bold">
          جاري إعادة الاتصال...
        </div>
      )}
      {joining && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
          <div className="text-center text-white">
            <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <div className="font-bold">جاري دخول الغرفة...</div>
          </div>
        </div>
      )}
    <div
      className="lg-window flex h-[100dvh] min-h-0 flex-col select-none"
      style={{
        ['--room-title' as any]: room?.titleColor || '#bcbfdc',
        ['--room-font' as any]: room?.textColor || '#3e3e7b',
        backgroundColor: room?.titleColor || undefined,
        color: room?.textColor || undefined,
      }}
    >
      {/* Mobile Header */}
      <div dir="ltr" className="flex lg:hidden h-12 shrink-0 items-center justify-between px-2.5 bg-[#4a9bd9] text-white shadow-sm relative z-40">
        <div className="flex items-center gap-1.5 bg-white text-slate-900 rounded-lg px-2.5 py-1 max-w-[52%] shadow-xs">
          <Volume2 className="w-4 h-4 text-[#2596be] shrink-0" />
          <span className="truncate text-xs font-bold">
            {participants.find((p) => p.hasMic)?.user?.displayName || participants.find((p) => p.hasMic)?.user?.username || room?.title || 'الغرفة'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setMobileMembersOpen((v) => !v)} className={`relative p-1.5 rounded-lg ${mobileMembersOpen ? 'bg-white/25' : ''}`}>
            <Users className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 bg-amber-400 text-black text-[9px] font-extrabold rounded-full px-1">{participants.length}</span>
          </button>
          <button type="button" onClick={() => { setMobileMembersOpen(false); setActiveTab('public'); }} className={`relative p-1.5 rounded-lg ${!mobileMembersOpen ? 'bg-white/25' : ''}`}>
            <MessageSquare className="w-5 h-5" />
            {pmChats.length > 0 && <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[9px] font-extrabold rounded-full px-1">{pmChats.length}</span>}
          </button>
          <button type="button" onClick={() => setMobileMenuOpen((v) => !v)} className="p-1.5 rounded-lg"><Menu className="w-5 h-5" /></button>
        </div>

        {mobileMenuOpen && (
          <div dir="rtl" className="absolute top-12 right-2 w-48 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-xl shadow-xl border py-1.5 text-xs font-bold z-50">
            {((user?.nameBadge && user.nameBadge !== 'NONE') || user?.globalRole === 'SUPER_ADMIN') && (
              <>
                <button type="button" onClick={() => { setShowProfileUserId(user?.id || null); setMobileMenuOpen(false); }} className="w-full text-right px-3 py-2 hover:bg-slate-100">✏️ ملفي الشخصي</button>
                <button type="button" onClick={() => { setShowFriends(true); setMobileMenuOpen(false); }} className="w-full text-right px-3 py-2 hover:bg-slate-100">👥 الأصدقاء {friendRequestsCount > 0 ? `(${friendRequestsCount})` : ''}</button>
              </>
            )}
            <button type="button" onClick={() => { setShowUserSettings(true); setMobileMenuOpen(false); }} className="w-full text-right px-3 py-2 hover:bg-slate-100">⚙️ إعداداتي</button>
            {hasPerm('MANAGE_ROOM') && (
              <button type="button" onClick={() => { setPendingReportsCount(0); setShowManagementModal(true); setMobileMenuOpen(false); }} className="w-full text-right px-3 py-2 hover:bg-slate-100">🛡️ لوحة إدارة الغرفة {pendingReportsCount > 0 ? `(${pendingReportsCount})` : ''}</button>
            )}
            <button type="button" onClick={() => navigate('/')} className="w-full text-right px-3 py-2 text-rose-600">🚪 خروج من الغرفة</button>
          </div>
        )}
      </div>

      {/* Desktop Top Menubar */}
      <div className="lg-menubar hidden lg:flex items-center justify-between px-2 text-xs font-bold">
        <span>{room?.title || 'جاري التحميل...'}</span>
        <div className="flex items-center gap-2">
          <audio ref={ambientAudioRef} loop className="hidden" />
          {room?.isAmbientPlaying && room?.ambientAudioUrl && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span className="max-w-[120px] truncate text-[11px]">{room.ambientAudioTitle || 'راديو الغرفة'}</span>
              <button type="button" onClick={() => setAmbientMuted((m) => !m)} className="px-1">
                {ambientMuted ? '🔇' : '🔊'}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={ambientMuted ? 0 : ambientVolume}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setAmbientMuted(v === 0);
                  setAmbientVolume(v);
                  localStorage.setItem('seechat:ambientVol', String(v));
                }}
                className="w-14 accent-emerald-500"
              />
            </div>
          )}
          {((user?.nameBadge && user.nameBadge !== 'NONE') || user?.globalRole === 'SUPER_ADMIN') && (
            <>
              <button type="button" onClick={() => setShowProfileUserId(user?.id || null)} className="px-2 py-0.5 rounded hover:bg-black/10 flex items-center gap-1 text-[11px] font-bold">
                <span>✏️</span><span>ملفي</span>
              </button>
              <button type="button" onClick={() => setShowFriends(true)} className="relative px-2 py-0.5 rounded hover:bg-black/10 flex items-center gap-1 text-[11px] font-bold">
                <Users className="w-3.5 h-3.5" /><span>الأصدقاء</span>
                {friendRequestsCount > 0 && <span className="px-1 rounded-full bg-rose-600 text-white text-[9px]">{friendRequestsCount}</span>}
              </button>
            </>
          )}
          <button type="button" onClick={() => setShowUserSettings(true)} className="px-2 py-0.5 rounded hover:bg-black/10 flex items-center gap-1 text-[11px] font-bold">
            <SlidersHorizontal className="w-3.5 h-3.5" /><span>إعداداتي</span>
          </button>
          <button type="button" onClick={() => navigate('/')} className="px-2.5 py-0.5 rounded bg-rose-600 text-white">خروج</button>
        </div>
      </div>

      {/* Main Body */}
      <div
        dir="ltr"
        className="lg-body flex min-h-0 flex-1 gap-0"
        style={{ backgroundColor: room?.backColor || undefined }}
        onTouchStart={(e) => { (e.currentTarget as any)._swx = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          const sx = (e.currentTarget as any)._swx as number | undefined;
          if (sx == null) return;
          const dx = e.changedTouches[0].clientX - sx;
          if (dx > 60) setMobileMembersOpen(true);
          else if (dx < -60) setMobileMembersOpen(false);
        }}
      >
        {mobileMembersOpen && <div className="lg:hidden fixed inset-0 top-12 bg-black/40 z-30" onClick={() => setMobileMembersOpen(false)} />}

        <RoomParticipantsSidebar
          room={room}
          user={user}
          participants={participants}
          sortedParticipants={sortedParticipants}
          selectedUserId={selectedUserId}
          selectedParticipant={selectedParticipant}
          ignoredUsers={ignoredUsers}
          mobileMembersOpen={mobileMembersOpen}
          panelWidth={panelWidth}
          myStatus={myStatus}
          micEnabled={micEnabled}
          voiceConnected={voiceConnected}
          pttMode={pttMode}
          pttHolding={pttHolding}
          handRaised={handRaised}
          speakerMuted={speakerMuted}
          micSpeakers={micSpeakers}
          micQueue={micQueue}
          activeSpeakerIds={activeSpeakerIds}
          nowTick={nowTick}
          pendingReportsCount={pendingReportsCount}
          hasPerm={hasPerm}
          onSelectUser={setSelectedUserId}
          onOpenMenu={(p, x, y) => setMemberMenu({ participant: p, x, y })}
          onOpenPrivateChat={openPrivateChat}
          onChangeStatus={(st) => {
            setMyStatus(st);
            socketRef.current?.emit('SetStatus', { roomId, status: st });
          }}
          onToggleTalk={toggleTalk}
          onPttHoldChange={(holding) => {
            setPttHolding(holding);
            if (holding) localAudioTrackRef.current?.unmute().catch(() => {});
            else localAudioTrackRef.current?.mute().catch(() => {});
          }}
          onTogglePttMode={() => setPttMode((m) => !m)}
          onToggleHand={toggleHand}
          onToggleSpeakerMute={() => setSpeakerMuted((s) => !s)}
          onOpenVoteModal={() => setShowVoteModal(true)}
          onOpenBroadcastModal={() => setShowBroadcastModal(true)}
          onOpenManagementModal={() => { setPendingReportsCount(0); setShowManagementModal(true); }}
          onEmitSocket={(ev, payload) => socketRef.current?.emit(ev, { roomId, ...payload })}
        />

        {/* Desktop Resizer */}
        <div
          className="hidden lg:block w-[6px] shrink-0 cursor-col-resize"
          onMouseDown={(e) => {
            const startX = e.clientX;
            const startW = panelWidth;
            const onMove = (ev: MouseEvent) => setPanelWidth(Math.min(480, Math.max(240, startW + ev.clientX - startX)));
            const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
          }}
        />

        {/* Chat Area */}
        <section className="lg-panel flex min-w-0 flex-1 flex-col" style={{ borderColor: room?.borderColor || undefined }} dir="rtl">
          <div className="lg-head flex items-center gap-1 px-2 overflow-x-auto text-xs">
            <button type="button" onClick={() => setActiveTab('public')} className={`px-3 py-1 rounded-t border-b-2 font-bold ${activeTab === 'public' ? 'border-[#2596be] bg-white dark:bg-slate-900' : 'opacity-70'}`}>
              الدردشة العامة
            </button>
            {pmChats.map((c) => (
              <div
                key={c.peerId}
                onClick={() => {
                  setActiveTab(c.peerId);
                  setPmChats((prev) => prev.map((x) => (x.peerId === c.peerId ? { ...x, unread: 0 } : x)));
                }}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-t border-b-2 cursor-pointer font-bold ${activeTab === c.peerId ? 'border-[#2596be] bg-white dark:bg-slate-900' : 'opacity-70'}`}
              >
                <span>خاص: {c.peerName}</span>
                {(c.unread ?? 0) > 0 && activeTab !== c.peerId && (
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">{c.unread}</span>
                )}
                <button type="button" onClick={(e) => { e.stopPropagation(); setPmChats((prev) => prev.filter((x) => x.peerId !== c.peerId)); if (activeTab === c.peerId) setActiveTab('public'); }}>
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {broadcastBanner && (
            <div className="bg-amber-400/20 border-b border-amber-500/40 px-3 py-2 flex items-center justify-between text-xs">
              <span>📢 <strong>إذاعة من {broadcastBanner.senderName}:</strong> {broadcastBanner.message}</span>
              <button onClick={() => setBroadcastBanner(null)}><X className="w-3.5 h-3.5" /></button>
            </div>
          )}

          {activeVote && (
            <div className="bg-indigo-500/10 border-b p-3 text-xs space-y-2">
              <div className="flex justify-between font-bold">
                <span>📊 تصويت: {activeVote.question}</span>
                {hasPerm('VOTE_CONTROL') && <button onClick={() => socketRef.current?.emit('CancelVote', { roomId, voteId: activeVote.id })} className="text-rose-500">إنهاء</button>}
              </div>
              <div className="flex flex-wrap gap-2">
                {(activeVote.options as string[]).map((opt, idx) => (
                  <button key={idx} onClick={() => socketRef.current?.emit('CastVote', { roomId, voteId: activeVote.id, choice: idx })} className="px-3 py-1 rounded bg-white dark:bg-slate-800 border">
                    {opt} ({(activeVote.ballots || []).filter((b: any) => b.choice === idx).length})
                  </button>
                ))}
              </div>
            </div>
          )}

          <RoomChatMessages
            activeTab={activeTab}
            welcomeDismissed={welcomeDismissed}
            room={room}
            user={user}
            messages={messages}
            participants={participants}
            ignoredUsers={ignoredUsers}
            entryExitAlerts={userSettings.entryExitAlerts}
            activePmChat={activePmChat}
            messagesEndRef={messagesEndRef}
            hasDeletePerm={hasPerm('DELETE_MESSAGE')}
            onDeleteMessage={(messageId) => socketRef.current?.emit('DeleteMessage', { roomId, messageId })}
            onReport={setReportTarget}
          />

          {typingUsers.length > 0 && activeTab === 'public' && <div className="px-3 py-0.5 text-[11px] text-slate-500">{typingUsers.join('، ')} يكتب الآن...</div>}

          <div className="lg-msgbar p-1.5 space-y-1.5 relative">
            {showSmileys && <EmojiPicker onSelect={(code) => setText((prev) => prev + ` ${code} `)} onClose={() => setShowSmileys(false)} />}
            <div className="flex items-center gap-1.5 px-1 overflow-x-auto">
              <button type="button" onClick={() => setIsBold((b) => !b)} className={`p-1 rounded ${isBold ? 'bg-[#2596be] text-white' : ''}`}><Bold className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setIsItalic((i) => !i)} className={`p-1 rounded ${isItalic ? 'bg-[#2596be] text-white' : ''}`}><Italic className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setIsUnderline((u) => !u)} className={`p-1 rounded ${isUnderline ? 'bg-[#2596be] text-white' : ''}`}><Underline className="w-3.5 h-3.5" /></button>
              <select value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="bg-white dark:bg-slate-800 border rounded text-[11px] px-1">
                {[12, 14, 16, 18, 20, 22].map((sz) => <option key={sz} value={sz}>{sz}px</option>)}
              </select>
              <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent" />
              {room?.smileysEnabled !== false && (
                <button type="button" onClick={() => setShowSmileys((s) => !s)} className="p-1 rounded hover:bg-black/10"><Smile className="w-4 h-4" /></button>
              )}
              <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
              {(room?.allowPictures !== false || isMod) && (
                <button type="button" onClick={() => fileInputRef.current?.click()} className="p-1 rounded hover:bg-black/10">
                  <img src="/assets/send-picture-BD6QXhNT.png" alt="صورة" className="w-4 h-4" />
                </button>
              )}
              <button type="button" onClick={() => setPaused((p) => !p)} className={`p-1 rounded ${paused ? 'bg-amber-400' : ''}`}>
                <img src="/assets/pause-chat-C6FiNIA8.png" alt="إيقاف" className="w-4 h-4" />
              </button>
              {hasPerm('CLEAR_CHAT') && (
                <button type="button" onClick={() => socketRef.current?.emit('ClearChat', { roomId })} className="p-1 rounded hover:bg-black/10">
                  <img src="/assets/clear-broom-DzfORRFV.png" alt="مسح" className="w-4 h-4" />
                </button>
              )}
            </div>

            <form onSubmit={sendMessage} className="flex items-center gap-1.5">
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (activeTab === 'public') socketRef.current?.emit('SetTyping', { roomId, isTyping: e.target.value.length > 0 });
                }}
                placeholder={activeTab === 'public' ? 'اكتب رسالتك هنا...' : 'اكتب رسالة خاصة...'}
                className="flex-1 bg-white dark:bg-slate-900 border border-slate-400 rounded px-3 py-1.5 text-sm text-black dark:text-white"
              />
              <button type="submit" className="px-4 py-1.5 rounded bg-[#2596be] text-white text-xs font-bold flex items-center gap-1">
                <img src="/assets/send-ktZL6SW6.png" alt="" className="w-4 h-4" />
                <span>إرسال</span>
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Modals */}
      <VoteModal
        open={showVoteModal}
        onClose={() => setShowVoteModal(false)}
        onStartVote={(question, options) => socketRef.current?.emit('StartVote', { roomId, question, options })}
      />

      <BroadcastModal
        open={showBroadcastModal}
        onClose={() => setShowBroadcastModal(false)}
        onSendBroadcast={(message) => socketRef.current?.emit('Broadcast', { roomId, message })}
      />

      <RankModal
        target={rankTarget}
        myPower={myPower}
        rankChoice={rankChoice}
        rankCustomPerms={rankCustomPerms}
        setRankChoice={setRankChoice}
        setRankCustomPerms={setRankCustomPerms}
        onClose={() => setRankTarget(null)}
        onSave={(password) => {
          socketRef.current?.emit('GrantRank', {
            roomId,
            targetUserId: rankTarget.userId,
            rank: rankChoice,
            password,
            permissions: rankChoice === 'GUEST' ? [] : rankCustomPerms,
          });
          setRankTarget(null);
        }}
      />

      {showManagementModal && (
        <RoomManagementModal
          roomId={roomId!}
          roomTitle={room?.title || 'الغرفة'}
          onClose={() => setShowManagementModal(false)}
          onSettingsUpdated={() => {
            api.get(`/rooms/${roomId}`).then((res) => setRoom(res.data));
            socketRef.current?.emit('NotifySettingsUpdated', { roomId });
          }}
          onAmbientUpdated={(amb) => {
            socketRef.current?.emit('UpdateRoomAmbient', { roomId, ...amb });
          }}
        />
      )}

      {showUserSettings && (
        <UserSettingsModal
          initial={userSettings}
          onSave={(next) => {
            setUserSettings(next);
            applyLanguage(next.language);
            socketRef.current?.emit('SetPmPrivacy', { roomId, pmPrivacy: next.pmPrivacy });
            api.put('/users/me/settings', { showOnlineRoomToFriends: next.showOnlineRoomToFriends }).catch(() => {});
          }}
          onClose={() => setShowUserSettings(false)}
        />
      )}

      {giftModalOpen && giftReceiver && (
        <GiftPickerModal
          open={giftModalOpen}
          onClose={() => setGiftModalOpen(false)}
          roomId={roomId!}
          receiverId={giftReceiver.id}
          receiverName={giftReceiver.name}
          balance={balance}
          onSend={(giftId, quantity, note) => {
            socketRef.current?.emit('SendGift', { roomId, receiverId: giftReceiver.id, giftId, quantity, note })
          }}
        />
      )}

      {giftOverlay && userSettings.giftEffectsEnabled && (
        <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
          <GiftAnimatedIcon icon={giftOverlay.icon} lottieUrl={giftOverlay.lottieUrl} size={96} />
          <div className="absolute bottom-1/3 text-center">
            <div className="text-lg font-bold text-amber-600">{giftOverlay.from} → {giftOverlay.to}</div>
          </div>
        </div>
      )}

      {userSettings.giftEffectsEnabled && <GiftComboStack gift={lastGift} />}
      {userSettings.giftEffectsEnabled && <GiftStageOverlay gift={lastGift} />}

      <FriendsModal
        open={showFriends}
        onClose={() => setShowFriends(false)}
        onOpenProfile={(uid) => {
          setShowFriends(false);
          setShowProfileUserId(uid);
        }}
        onRequestsCountChange={setFriendRequestsCount}
      />

      <SmartReportModal
        roomId={roomId!}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={() =>
          setMessages((prev) => [
            ...prev,
            {
              id: `sys-rep-${Date.now()}`,
              kind: 'system',
              event: 'settingsUpdated',
              memberName: 'تم إرسال البلاغ لإدارة الغرفة بنجاح',
              createdAt: new Date().toISOString(),
            },
          ])
        }
      />

      <CoinTransferModal
        target={transferTarget}
        balance={balance}
        onClose={() => setTransferTarget(null)}
        onConfirm={(amount, note) => {
          if (!transferTarget) return;
          socketRef.current?.emit('TransferCoins', { roomId, receiverId: transferTarget.id, amount, note });
        }}
      />

      {showProfileUserId && (
        <ProfileModal
          userId={showProfileUserId}
          roomId={roomId}
          onProfileUpdated={() => {
            if (roomId) api.get(`/rooms/${roomId}/participants`).then((res) => setParticipants(res.data)).catch(() => {});
          }}
          onClose={() => setShowProfileUserId(null)}
        />
      )}

      <MemberContextMenu
        menu={memberMenu}
        roomOwnerUserId={room?.ownerUserId}
        currentUser={user}
        isMod={isMod}
        myPower={myPower}
        canGrantRanks={canGrantRanks}
        ignoredUsers={ignoredUsers}
        hasPerm={hasPerm}
        onClose={() => setMemberMenu(null)}
        onShowProfile={setShowProfileUserId}
        onOpenPrivateChat={openPrivateChat}
        onMention={(name) => setText((prev) => `${prev} @${name} `)}
        onOpenGift={(t) => { setGiftReceiver(t); setGiftModalOpen(true); }}
        onOpenTransfer={setTransferTarget}
        onOpenReport={({ userId: uid, name }) => {
          setReportTarget({
            reportedUserId: uid,
            reportedName: name,
            sourceType: 'PROFILE',
            messageText: `إبلاغ عن العضو ${name} داخل الغرفة`,
            contextMessages: messages
              .slice(-5)
              .filter((x) => x.kind !== 'system' && x.text)
              .map((x) => ({
                senderName: x.sender?.displayName || x.username || 'عضو',
                text: x.text,
                createdAt: x.createdAt,
              })),
          });
        }}
        onToggleIgnore={(uid) => {
          setIgnoredUsers((prev) => { const n = new Set(prev); n.has(uid) ? n.delete(uid) : n.add(uid); return n; });
        }}
        onEmitSocket={(ev, payload) => socketRef.current?.emit(ev, { roomId, ...payload })}
        onOpenRankModal={(participant, defaultPerms) => {
          setRankChoice(participant.rank === 'GUEST' ? 'MEMBER' : participant.rank);
          setRankCustomPerms(defaultPerms);
          setRankTarget(participant);
        }}
      />
    </div>
  </>
  );
}
