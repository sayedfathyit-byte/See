import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { AudioPresets, Room as LiveKitRoom, RoomEvent, createLocalAudioTrack, type LocalAudioTrack } from 'livekit-client';
import { api, API_BASE, WS_URL, getDeviceId } from '../api/client';
import { DEFAULT_RANK_PERMISSIONS } from '../data/permissions';
import { useAuth } from '../context/AuthContext';
import {
  X,
  Volume2,
  Smile,
  Mic,
  MoreHorizontal,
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
import { FriendsModal } from '../components/FriendsModal';
import { SmartReportModal, type SmartReportTarget } from '../components/SmartReportModal';
import { alerts } from '../utils/soundAlerts';
import { applyLanguage } from '../data/i18n';
import { RANK_INFO } from '../components/room/roomConstants';
import { RoomParticipantsSidebar } from '../components/room/RoomParticipantsSidebar';
import { RoomChatMessages } from '../components/room/RoomChatMessages';
import { MemberContextMenu } from '../components/room/MemberContextMenu';
import { BroadcastModal, CoinTransferModal, RankModal, VoteModal } from '../components/room/RoomModals';
import { setSpeakerphoneRoute } from '../native/SeeAudio';
import { setRoomKeepAlive } from '../native/SeeRoomKeepAlive';
import { Capacitor } from '@capacitor/core';
import { loadComposerSettings, saveComposerSettings, type ComposerSettings } from '../data/composerSettings';
import { showChatNotification } from '../native/AppNotifications';
import { loadAppearanceSettings, type AppearanceSettings } from '../data/appearanceSettings';

const AUDIO_OUTPUT_DEVICE_KEY = 'seechat:audioOutputDevice';

export default function RoomPage() {
  const { id: roomId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, token, loading } = useAuth();
  const roomPassword = (location.state as any)?.roomPassword;

  const [room, setRoom] = useState<any>(() => {
    const initialRoom = (location.state as any)?.room;
    return initialRoom?.id === roomId ? initialRoom : null;
  });
  const [appearanceSettings, setAppearanceSettings] = useState<AppearanceSettings>(loadAppearanceSettings);
  const [participants, setParticipants] = useState<any[]>([]);
  const [joining, setJoining] = useState(true);
  const [joiningMessage, setJoiningMessage] = useState('جاري الاتصال بالخادم...');
  const [reconnecting, setReconnecting] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [composerSettings, setComposerSettings] = useState<ComposerSettings>(loadComposerSettings);
  const { textColor, fontSize, isBold, isItalic, isUnderline } = composerSettings;
  const [showSmileys, setShowSmileys] = useState(false);
  const [showComposerTools, setShowComposerTools] = useState(false);
  const [paused, setPaused] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [myStatus, setMyStatus] = useState<'online' | 'busy' | 'away' | 'on_phone'>('online');
  const [error, setError] = useState('');
  const [roomNotice, setRoomNotice] = useState<{ title: string; message: string } | null>(null);
  const [privateWarning, setPrivateWarning] = useState<{ message: string; byName?: string } | null>(null);
  const [panelWidth, setPanelWidth] = useState(292);
  const [mobileMembersOpen, setMobileMembersOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [voiceConnected, setVoiceConnected] = useState(false);
  const [voiceReconnecting, setVoiceReconnecting] = useState(false);
  const [voiceConnectionInterrupted, setVoiceConnectionInterrupted] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);
  const [audioRouteWarning, setAudioRouteWarning] = useState('');
  const [handRaised, setHandRaised] = useState(false);
  const lkRoomRef = useRef<LiveKitRoom | null>(null);
  const voiceConnectInFlightRef = useRef(false);
  const voiceSessionEstablishedRef = useRef(false);

  const [pmChats, setPmChats] = useState<Array<{ peerId: string; peerName: string; messages: any[]; unread?: number }>>([]);
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [giftReceiver, setGiftReceiver] = useState<{ id: string; name: string } | null>(null);
  const [balance, setBalance] = useState(0);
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
  const remoteAudioElementsRef = useRef<Set<HTMLAudioElement>>(new Set());
  const speakerMutedRef = useRef(speakerMuted);
  const voiceConnectedRef = useRef(voiceConnected);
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
  const typingTimerRef = useRef<number | null>(null);
  const typingActiveRef = useRef(false);
  // Room actions wait for the server to confirm membership after JoinRoom.
  const roomJoinedRef = useRef(false);
  const entrySoundPlayedRef = useRef(false);

  const emitRoomEvent = (event: string, payload: Record<string, any> = {}) => {
    const socket = socketRef.current;
    if (!roomJoinedRef.current || !socket?.connected) return false;
    socket.emit(event, { ...payload, roomId });
    return true;
  };

  const updateTyping = (isTyping: boolean) => {
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = null;
    if (isTyping) {
      if (!roomJoinedRef.current) {
        typingActiveRef.current = false;
        return;
      }
      if (!typingActiveRef.current) emitRoomEvent('SetTyping', { isTyping: true });
      typingActiveRef.current = true;
      typingTimerRef.current = window.setTimeout(() => {
        emitRoomEvent('SetTyping', { isTyping: false });
        typingActiveRef.current = false;
        typingTimerRef.current = null;
      }, 1800);
    } else {
      if (typingActiveRef.current) emitRoomEvent('SetTyping', { isTyping: false });
      typingActiveRef.current = false;
    }
  };

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    const root = document.documentElement;
    const visualViewport = window.visualViewport;
    const syncRoomViewport = () => {
      const viewport = window.visualViewport;
      const height = viewport?.height ?? window.innerHeight;
      const offsetTop = viewport?.offsetTop ?? 0;
      root.style.setProperty('--see-room-viewport-height', `${Math.max(1, height)}px`);
      root.style.setProperty('--see-room-viewport-top', `${Math.max(0, offsetTop)}px`);
    };

    syncRoomViewport();
    window.addEventListener('resize', syncRoomViewport);
    window.addEventListener('orientationchange', syncRoomViewport);
    visualViewport?.addEventListener('resize', syncRoomViewport);
    visualViewport?.addEventListener('scroll', syncRoomViewport);

    return () => {
      window.removeEventListener('resize', syncRoomViewport);
      window.removeEventListener('orientationchange', syncRoomViewport);
      visualViewport?.removeEventListener('resize', syncRoomViewport);
      visualViewport?.removeEventListener('scroll', syncRoomViewport);
      root.style.removeProperty('--see-room-viewport-height');
      root.style.removeProperty('--see-room-viewport-top');
    };
  }, []);

  useEffect(() => {
    userSettingsRef.current = userSettings;
    applyLanguage(userSettings.language);
  }, [userSettings]);

  useEffect(() => {
    const refreshAppearance = () => setAppearanceSettings(loadAppearanceSettings());
    window.addEventListener('seechat:appearance-updated', refreshAppearance);
    return () => window.removeEventListener('seechat:appearance-updated', refreshAppearance);
  }, []);

  useEffect(() => {
    saveComposerSettings(composerSettings);
  }, [composerSettings]);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    speakerMutedRef.current = speakerMuted;
    for (const element of remoteAudioElementsRef.current) element.muted = speakerMuted;
  }, [speakerMuted]);

  useEffect(() => {
    voiceConnectedRef.current = voiceConnected;
  }, [voiceConnected]);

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
    if (!voiceConnected || !micEnabled || !localAudioTrackRef.current) return;
    if (!pttMode) {
      setPttHolding(false);
      localAudioTrackRef.current.unmute().catch(() => {});
      return;
    }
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
    const stopPtt = () => {
      setPttHolding(false);
      localAudioTrackRef.current?.mute().catch(() => {});
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', stopPtt);
    document.addEventListener('visibilitychange', stopPtt);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', stopPtt);
      document.removeEventListener('visibilitychange', stopPtt);
    };
  }, [pttMode, voiceConnected, micEnabled]);

  const myParticipant = participants.find((p) => p.userId === user?.id);
  const myRestrictions = new Set<string>(Array.isArray(myParticipant?.restrictions) ? myParticipant.restrictions : []);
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
    setRoomKeepAlive({ active: true });

    socket.on('connect', () => {
      roomJoinedRef.current = false;
      setJoining(true);
      setJoiningMessage('تم الاتصال بالخادم، جاري دخول الغرفة...');
      setReconnecting(false);
      socket.emit('JoinRoom', { roomId, password: roomPassword });
    });

    const heartbeatTimer = window.setInterval(() => {
      emitRoomEvent('RoomHeartbeat');
    }, 30000);

    socket.on('disconnect', () => {
      roomJoinedRef.current = false;
      typingActiveRef.current = false;
      setJoining(true);
      setJoiningMessage('انقطع الاتصال، جاري إعادة الاتصال...');
      setReconnecting(true);
    });

    socket.on('connect_error', () => {
      setJoining(true);
      setJoiningMessage('تعذر الاتصال بالخادم، جاري إعادة المحاولة...');
      setReconnecting(true);
    });

    socket.on('RoomError', (p: { message: string; code?: string; eventName?: string }) => {
      if (p.code === 'ROOM_MEMBERSHIP_REQUIRED') {
        console.warn(`[SEEChat] Ignored ${p.eventName || 'room'} request before room membership was confirmed.`);
        return;
      }
      if (p.code === 'ROOM_JOIN_FAILED') setRoomKeepAlive({ active: false });
      if (p.code === 'ROOM_JOIN_FAILED') alerts.error();
      setError(p.message || 'تعذر دخول الغرفة');
    });
    socket.on('Error', (p: { message: string }) => alert(p.message));

    socket.on('RoomJoined', ({ roomId: joinedRoomId, participant }: any) => {
      if (joinedRoomId !== roomId || !participant) return;
      roomJoinedRef.current = true;
      setRoomKeepAlive({ active: true });
      if (!entrySoundPlayedRef.current) {
        entrySoundPlayedRef.current = true;
        alerts.room();
      }
      setError('');
      emitRoomEvent('SetPmPrivacy', { pmPrivacy: userSettingsRef.current.pmPrivacy });
      setParticipants((prev) => (prev.some((x) => x.userId === participant.userId) ? prev.map((x) => (x.userId === participant.userId ? participant : x)) : [...prev, participant]));
      setJoining(false);
      api.get(`/rooms/${roomId}/participants`).then(({ data }) => setParticipants(data)).catch(() => {});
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
        if (!userSettingsRef.current.muteMentionAlerts) {
          void showChatNotification('تم ذكرك في الغرفة', `${msg.sender?.displayName || msg.sender?.username || 'عضو'}: ${msg.text}`.slice(0, 220), roomId || '');
        }
      }
    });
    socket.on('MessageDeleted', ({ messageId }: any) => setMessages((prev) => prev.filter((m) => m.id !== messageId)));

    socket.on('PrivateMessage', (msg: any) => {
      const peerId = msg.senderId === user?.id ? msg.receiverId : msg.senderId;
      const peerName = msg.sender?.displayName || msg.sender?.username || 'محادثة خاصة';
      if (msg.senderId !== user?.id && canPlaySound('pm')) alerts.pm();
      if (msg.senderId !== user?.id && !userSettingsRef.current.mutePmAlerts) {
        void showChatNotification(`رسالة من ${peerName}`, String(msg.text || 'أرسل لك رسالة').slice(0, 220), roomId || '');
      }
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
      if (userId === user?.id) {
        setHandRaised(false);
        alerts.talk();
      }
      if (name) pushSystemEvent('micGiven', name, byName);
    });

    socket.on('MicRevoked', ({ userId, byName }: any) => {
      const target = participantsRef.current.find((p) => p.userId === userId);
      const name = target?.user?.displayName || target?.user?.username;
      setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, hasMic: false, micExpiresAt: null } : p)));
      if (userId === user?.id && localAudioTrackRef.current) {
        localAudioTrackRef.current.mute().catch(() => {});
        setMicEnabled(false);
        setRoomKeepAlive({ active: true, voiceActive: voiceConnectedRef.current, microphoneActive: false });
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

    socket.on('MicsCleared', () => {
      setParticipants((prev) => prev.map((p) => ({ ...p, hasMic: false, micExpiresAt: null })));
      if (localAudioTrackRef.current) localAudioTrackRef.current.mute().catch(() => {});
      setMicEnabled(false);
      setRoomKeepAlive({ active: true, voiceActive: voiceConnectedRef.current, microphoneActive: false });
    });
    socket.on('ParticipantMuted', ({ userId, isMuted, byName }: any) => {
      const target = participantsRef.current.find((p) => p.userId === userId);
      const name = target?.user?.displayName || target?.user?.username;
      setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, isMuted } : p)));
      if (name) pushSystemEvent(isMuted ? 'muted' : 'unmuted', name, byName);
    });

    socket.on('Kicked', ({ byName }: any = {}) => {
      roomJoinedRef.current = false;
      setRoomKeepAlive({ active: false });
      socket.disconnect();
      setRoomNotice({ title: 'تم طردك من الغرفة', message: byName ? `بواسطة ${byName}. يمكنك العودة إلى قائمة الغرف.` : 'يمكنك العودة إلى قائمة الغرف.' });
    });

    socket.on('ParticipantKicked', ({ userId, byName }: any) => {
      if (userId === user?.id) {
        // The target receives a dedicated Kicked event with the explanatory modal.
      } else {
        const target = participantsRef.current.find((p) => p.userId === userId);
        const name = target?.user?.displayName || target?.user?.username;
        setParticipants((prev) => prev.filter((p) => p.userId !== userId));
        if (name) pushSystemEvent('kicked', name, byName || 'الإدارة');
      }
    });

    socket.on('ParticipantBanned', ({ userId, reason, byName }: any) => {
      if (userId === user?.id) {
        roomJoinedRef.current = false;
        setRoomKeepAlive({ active: false });
        socket.disconnect();
        setRoomNotice({ title: 'تم حظرك من الغرفة', message: reason || 'لا يمكنك دخول هذه الغرفة حتى ينتهي الحظر.' });
      } else {
        const target = participantsRef.current.find((p) => p.userId === userId);
        const name = target?.user?.displayName || target?.user?.username;
        setParticipants((prev) => prev.filter((p) => p.userId !== userId));
        if (name) pushSystemEvent('banned', name, byName || 'الإدارة');
      }
    });

    socket.on('ParticipantRestrictionsUpdated', ({ userId, restrictions }: any) => {
      setParticipants((prev) => prev.map((p) => (p.userId === userId ? { ...p, restrictions: restrictions || [] } : p)));
      if (userId === user?.id && Array.isArray(restrictions) && restrictions.includes('MIC')) {
        localAudioTrackRef.current?.mute().catch(() => {});
        setMicEnabled(false);
        setRoomKeepAlive({ active: true, voiceActive: voiceConnectedRef.current, microphoneActive: false });
      }
    });
    socket.on('ModerationWarning', ({ message, byName }: { message: string; byName?: string }) => {
      setPrivateWarning({ message, byName });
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

    const reconnectIfDisconnected = () => {
      if (voiceConnectedRef.current) {
        setSpeakerphoneRoute(true)
          .then(() => setAudioRouteWarning(''))
          .catch(() => setAudioRouteWarning('تعذر إعادة توجيه الصوت إلى مكبر الهاتف'));
      }
      if (socket.connected) return;
      setJoining(true);
      setReconnecting(true);
      socket.connect();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') reconnectIfDisconnected();
    };
    window.addEventListener('online', reconnectIfDisconnected);
    window.addEventListener('pageshow', reconnectIfDisconnected);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleBeforeUnload = () => {
      if (!roomJoinedRef.current) return;
      try { socket.emit('LeaveRoom', { roomId }) } catch {}
    }
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      window.clearInterval(heartbeatTimer);
      updateTyping(false);
      const wasRoomJoined = roomJoinedRef.current;
      roomJoinedRef.current = false;
      voiceSessionEstablishedRef.current = false;
      window.removeEventListener('online', reconnectIfDisconnected);
      window.removeEventListener('pageshow', reconnectIfDisconnected);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wasRoomJoined && socket.connected) socket.emit('LeaveRoom', { roomId });
      setRoomKeepAlive({ active: false });
      socket.disconnect();
      if (lkRoomRef.current) lkRoomRef.current.disconnect();
      localAudioTrackRef.current?.stop();
      localAudioTrackRef.current = null;
      for (const element of remoteAudioElementsRef.current) element.remove();
      remoteAudioElementsRef.current.clear();
      setSpeakerphoneRoute(false).catch(() => {});
    };
  }, [roomId, token]);

  const canUseRoomPermission = (perm?: string) => {
    if (!perm || perm === 'EVERYONE') return true;
    if (perm === 'MEMBERS_ONLY') return myPower >= 20;
    if (perm === 'ADMINS_ONLY') return myPower >= 40;
    return true;
  };

  const requestMicGrant = () => new Promise<void>((resolve, reject) => {
    const socket = socketRef.current;
    if (!socket) return reject(new Error('اتصال الغرفة غير جاهز'));
    const requestId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const timer = window.setTimeout(() => {
      socket.off('MicGrantResult', onResult);
      reject(new Error('لم يصل رد الغرفة على طلب المايك. حاول مرة أخرى.'));
    }, 10000);
    const onResult = (result: { requestId: string; ok: boolean; message?: string }) => {
      if (result.requestId !== requestId) return;
      window.clearTimeout(timer);
      socket.off('MicGrantResult', onResult);
      if (result.ok) resolve();
      else reject(new Error(result.message || 'لم تتم الموافقة على المايك'));
    };
    socket.on('MicGrantResult', onResult);
    if (!emitRoomEvent('GrantMic', { requestId })) {
      window.clearTimeout(timer);
      socket.off('MicGrantResult', onResult);
      reject(new Error('اتصال الغرفة غير جاهز'));
    }
  });

  const toggleTalk = async () => {
    const micRestricted = myRestrictions.has('MIC');
    if (micRestricted && voiceConnected) {
      alert('يمكنك سماع الغرفة، لكن تم إيقاف التحدث بالمايك عنك.');
      return;
    }
    if (!micRestricted && !canUseRoomPermission(room?.whoCanSpeak) && !myParticipant?.hasMic) {
      alert('التحدث بالمايك مقيد في إعدادات هذه الغرفة');
      return;
    }
    if (myParticipant?.isMuted) {
      alert('أنت مكتوم حالياً');
      return;
    }
    if (!voiceConnected) {
      if (voiceConnectInFlightRef.current) return;
      voiceConnectInFlightRef.current = true;
      const ensureRoomStillJoined = () => {
        if (roomJoinedRef.current) return;
        const canceled = new Error('انتهى اتصال الغرفة قبل اكتمال تشغيل الصوت');
        canceled.name = 'AbortError';
        throw canceled;
      };
      let pendingRoom: LiveKitRoom | null = null;
      let pendingAudioTrack: LocalAudioTrack | null = null;
      let requestedMic = false;
      try {
        let audioTrack: LocalAudioTrack | null = null;
        if (!micRestricted) {
          audioTrack = await createLocalAudioTrack({
            echoCancellation: true,
            noiseSuppression: false,
            autoGainControl: true,
          });
          pendingAudioTrack = audioTrack;
          ensureRoomStillJoined();
          if (!myParticipant?.hasMic) {
            requestedMic = true;
            await requestMicGrant();
            ensureRoomStillJoined();
          }
        }
        const { data } = await api.get(`/rooms/${roomId}/voice/token`);
        ensureRoomStillJoined();
        const lkRoom = new LiveKitRoom();
        pendingRoom = lkRoom;
        lkRoom.on(RoomEvent.TrackSubscribed, (track) => {
          if (track.kind === 'audio') {
            const el = track.attach() as HTMLAudioElement;
            el.autoplay = true;
            el.volume = 1;
            el.muted = speakerMutedRef.current;
            const savedOutputDevice = localStorage.getItem(AUDIO_OUTPUT_DEVICE_KEY);
            const setSinkId = (el as HTMLAudioElement & { setSinkId?: (deviceId: string) => Promise<void> }).setSinkId;
            if (savedOutputDevice && setSinkId) setSinkId.call(el, savedOutputDevice).catch(() => {});
            document.body.appendChild(el);
            remoteAudioElementsRef.current.add(el);
            el.play().then(() => setAudioPlaybackBlocked(false)).catch(() => setAudioPlaybackBlocked(true));
          }
        });
        lkRoom.on(RoomEvent.TrackUnsubscribed, (track) => {
          if (track.kind !== 'audio') return;
          for (const element of track.detach()) {
            element.remove();
            remoteAudioElementsRef.current.delete(element as HTMLAudioElement);
          }
        });
        lkRoom.on(RoomEvent.AudioPlaybackStatusChanged, () => {
          setAudioPlaybackBlocked(!lkRoom.canPlaybackAudio);
        });
        const showVoiceReconnecting = () => {
          if (!voiceSessionEstablishedRef.current) return;
          setVoiceReconnecting(true);
          setRoomKeepAlive({
            active: true,
            voiceActive: true,
            microphoneActive: Boolean(localAudioTrackRef.current && micEnabledRef.current),
          });
        };
        lkRoom.on(RoomEvent.Reconnecting, showVoiceReconnecting);
        lkRoom.on(RoomEvent.SignalReconnecting, showVoiceReconnecting);
        lkRoom.on(RoomEvent.Reconnected, () => {
          setVoiceReconnecting(false);
          setVoiceConnectionInterrupted(false);
          setVoiceConnected(true);
          setRoomKeepAlive({
            active: true,
            voiceActive: true,
            microphoneActive: Boolean(localAudioTrackRef.current && micEnabledRef.current),
          });
          setSpeakerphoneRoute(true)
            .then(() => setAudioRouteWarning(''))
            .catch(() => setAudioRouteWarning('تعذر إعادة توجيه الصوت إلى مكبر الهاتف'));
        });
        lkRoom.on(RoomEvent.Disconnected, () => {
          const sessionWasEstablished = voiceSessionEstablishedRef.current;
          voiceSessionEstablishedRef.current = false;
          setVoiceReconnecting(false);
          setVoiceConnectionInterrupted(sessionWasEstablished && roomJoinedRef.current);
          setVoiceConnected(false);
          setMicEnabled(false);
          setRoomKeepAlive({ active: roomJoinedRef.current, voiceActive: false, microphoneActive: false });
          setAudioPlaybackBlocked(false);
          setAudioRouteWarning('');
          localAudioTrackRef.current?.stop();
          localAudioTrackRef.current = null;
          lkRoomRef.current = null;
          for (const element of remoteAudioElementsRef.current) element.remove();
          remoteAudioElementsRef.current.clear();
          setSpeakerphoneRoute(false).catch(() => {});
        });
        lkRoom.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
          setActiveSpeakerIds(new Set(speakers.map((s) => s.identity)));
        });
        await lkRoom.connect(data.url, data.token);
        ensureRoomStillJoined();
        try {
          await setSpeakerphoneRoute(true);
          setAudioRouteWarning('');
        } catch {
          if (Capacitor.getPlatform() === 'android') setAudioRouteWarning('تعذر تشغيل مكبر الهاتف؛ تحقق من إخراج الصوت في الجهاز');
        }
        ensureRoomStillJoined();
        if (audioTrack) {
          await lkRoom.localParticipant.publishTrack(audioTrack, {
            audioPreset: AudioPresets.musicHighQualityStereo,
            forceStereo: true,
            dtx: false,
          });
          ensureRoomStillJoined();
        }
        try {
          await setSpeakerphoneRoute(true);
          setAudioRouteWarning('');
        } catch {
          if (Capacitor.getPlatform() === 'android') setAudioRouteWarning('تعذر تشغيل مكبر الهاتف؛ تحقق من إخراج الصوت في الجهاز');
        }
        ensureRoomStillJoined();
        if (audioTrack && pttMode) {
          await audioTrack.mute();
          ensureRoomStillJoined();
        }
        localAudioTrackRef.current = audioTrack;
        pendingAudioTrack = null;
        lkRoomRef.current = lkRoom;
        pendingRoom = null;
        voiceSessionEstablishedRef.current = true;
        setVoiceReconnecting(false);
        setVoiceConnectionInterrupted(false);
        setVoiceConnected(true);
        setMicEnabled(Boolean(audioTrack));
        setRoomKeepAlive({ active: true, voiceActive: true, microphoneActive: Boolean(audioTrack) });
      } catch (error: any) {
        pendingAudioTrack?.stop();
        pendingRoom?.disconnect();
        setSpeakerphoneRoute(false).catch(() => {});
        if (requestedMic) emitRoomEvent('RevokeMic');
        if (error?.name === 'AbortError' || !roomJoinedRef.current) {
          return;
        } else if (['NotAllowedError', 'PermissionDeniedError', 'SecurityError'].includes(error?.name)) {
          alert('اسمح باستخدام الميكروفون من نافذة الصلاحيات. لو كنت رفضت قبل كده، فعّله من إعدادات الموقع أو التطبيق ثم حاول مرة أخرى.');
        } else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
          alert('لم يتم العثور على ميكروفون متاح في الجهاز');
        } else if (error?.message?.includes('المايك') || error?.message?.includes('الغرفة')) {
          alert(error.message);
        } else {
          alert('تعذر تشغيل الصوت. تحقق من اتصال الإنترنت وصلاحية الميكروفون ثم حاول مرة أخرى.');
        }
      } finally {
        voiceConnectInFlightRef.current = false;
      }
      return;
    }
    if (lkRoomRef.current) {
      if (micRestricted) {
        alert('تم إيقاف التحدث بالمايك عنك في هذه الغرفة.');
        return;
      }
      const next = !micEnabled;
      if (next && !myParticipant?.hasMic) {
        try {
          await requestMicGrant();
        } catch (error: any) {
          alert(error?.message || 'لم تتم الموافقة على المايك');
          return;
        }
      }
      if (localAudioTrackRef.current) {
        if (next && !pttMode) await localAudioTrackRef.current.unmute();
        else await localAudioTrackRef.current.mute();
      } else {
        await lkRoomRef.current.localParticipant.setMicrophoneEnabled(next);
      }
      setMicEnabled(next);
      setRoomKeepAlive({ active: true, voiceActive: true, microphoneActive: next });
      if (!next) emitRoomEvent('RevokeMic');
    }
  };

  const toggleHand = () => {
    if (myRestrictions.has('MIC')) {
      alert('تم إيقاف التحدث بالمايك عنك في هذه الغرفة.');
      return;
    }
    const next = !handRaised;
    setHandRaised(next);
    emitRoomEvent(next ? 'RaiseHand' : 'LowerHand');
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (myRestrictions.has('CHAT')) {
      alert('تم إيقاف الكتابة عنك في هذه الغرفة.');
      return;
    }
    if (myParticipant?.isMuted && activeTab === 'public') {
      alert('أنت مكتوم حالياً');
      return;
    }
    if (!text.trim() || !roomJoinedRef.current || !socketRef.current?.connected) return;
    updateTyping(false);
    if (activeTab === 'public') {
      emitRoomEvent('SendMessage', {
        text: text.trim(),
        style: { color: textColor, bold: isBold, italic: isItalic, underline: isUnderline, size: fontSize },
      });
    } else {
      emitRoomEvent('SendPrivateMessage', {
        receiverId: activeTab,
        text: text.trim(),
        style: { color: textColor, bold: isBold, italic: isItalic, underline: isUnderline, size: fontSize },
      });
    }
    setText('');
    setShowSmileys(false);
  };

  const selectBrowserAudioOutput = async () => {
    const mediaDevices = navigator.mediaDevices as MediaDevices & {
      selectAudioOutput?: (options?: { deviceId?: string }) => Promise<MediaDeviceInfo>;
    };
    if (!mediaDevices?.selectAudioOutput) {
      alert('متصفحك لا يتيح اختيار مخرج الصوت من داخل الموقع. استخدم إعداد إخراج الصوت في الهاتف.');
      return;
    }
    try {
      const previousDeviceId = localStorage.getItem(AUDIO_OUTPUT_DEVICE_KEY) || undefined;
      const output = await mediaDevices.selectAudioOutput(previousDeviceId ? { deviceId: previousDeviceId } : undefined);
      localStorage.setItem(AUDIO_OUTPUT_DEVICE_KEY, output.deviceId);
      await Promise.all(Array.from(remoteAudioElementsRef.current).map(async (element) => {
        const setSinkId = (element as HTMLAudioElement & { setSinkId?: (deviceId: string) => Promise<void> }).setSinkId;
        if (setSinkId) await setSinkId.call(element, output.deviceId);
      }));
    } catch {
      alert('تعذر تغيير مخرج الصوت. راجع إذن اختيار السماعة في المتصفح.');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (myRestrictions.has('CHAT')) {
      alert('تم إيقاف الكتابة وإرسال الصور عنك في هذه الغرفة.');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    try {
      const { data } = await api.post('/uploads/chat-image', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (activeTab === 'public') {
        emitRoomEvent('SendMessage', { text: '📷 صورة', imageId: data.imageId });
      } else {
        emitRoomEvent('SendPrivateMessage', { receiverId: activeTab, text: '📷 صورة', imageId: data.imageId });
      }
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
      {voiceReconnecting && (
        <div role="status" aria-live="polite" className="fixed top-12 left-0 right-0 z-[997] bg-sky-700 px-3 py-2 text-center text-xs font-bold text-white shadow">
          جاري استعادة اتصال الصوت...
        </div>
      )}
      {voiceConnectionInterrupted && !voiceReconnecting && roomJoinedRef.current && (
        <div role="alert" className="fixed top-12 left-0 right-0 z-[997] flex items-center justify-center gap-3 bg-rose-700 px-3 py-2 text-center text-xs font-bold text-white shadow">
          <span>انقطع اتصال الصوت. يمكنك إعادة الاتصال بالغرفة الصوتية.</span>
          <button type="button" onClick={() => void toggleTalk()} className="rounded bg-white px-3 py-1 text-rose-800">
            إعادة الاتصال
          </button>
        </div>
      )}
      {joining && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
          <div className="text-center text-white">
            <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <div className="font-bold">{joiningMessage}</div>
          </div>
        </div>
      )}
      {(audioPlaybackBlocked || audioRouteWarning) && voiceConnected && !voiceReconnecting && !voiceConnectionInterrupted && (
        <div className="fixed top-12 left-0 right-0 z-[997] flex items-center justify-center gap-3 bg-sky-700 px-3 py-2 text-center text-xs font-bold text-white shadow">
          <span>{audioRouteWarning || 'اضغط لتشغيل صوت الغرفة'}</span>
          {audioPlaybackBlocked && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await lkRoomRef.current?.startAudio();
                  setAudioPlaybackBlocked(false);
                } catch {
                  setAudioPlaybackBlocked(true);
                }
              }}
              className="rounded bg-white px-3 py-1 text-sky-800"
            >
              تشغيل الصوت
            </button>
          )}
        </div>
      )}
    <div
      className="lg-window fixed inset-x-0 flex min-h-0 flex-col overflow-hidden select-none"
      style={{
        height: 'var(--see-room-viewport-height, 100dvh)',
        top: 'var(--see-room-viewport-top, 0px)',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        ['--room-title' as any]: appearanceSettings.theme === 'dark' ? '#0f172a' : room?.titleColor || '#bcbfdc',
        ['--room-font' as any]: appearanceSettings.theme === 'dark' ? '#e2e8f0' : room?.textColor || '#3e3e7b',
        backgroundColor: appearanceSettings.theme === 'dark' ? '#0f172a' : room?.titleColor || undefined,
        color: appearanceSettings.theme === 'dark' ? '#e2e8f0' : room?.textColor || undefined,
      }}
    >
      {/* Mobile Header */}
      <div dir="ltr" className="flex lg:hidden h-12 shrink-0 items-center justify-between px-2.5 bg-[#88898b] text-white shadow-sm relative z-40">
        <div className="flex items-center gap-1.5 bg-white text-slate-900 rounded-lg px-2.5 py-1 max-w-[52%] shadow-xs">
          <Volume2 className="w-4 h-4 text-[#2186a4] shrink-0" />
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
            <button type="button" onClick={() => navigate('/contact')} className="w-full text-right px-3 py-2 hover:bg-slate-100">✉️ اتصل بنا</button>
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
        className="lg-body flex min-h-0 flex-1 gap-0 overflow-hidden"
        style={{ backgroundColor: appearanceSettings.theme === 'dark' ? '#03111e' : room?.backColor || undefined }}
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
          micRestricted={myRestrictions.has('MIC')}
          pendingReportsCount={pendingReportsCount}
          hasPerm={hasPerm}
          onSelectUser={setSelectedUserId}
          onOpenMenu={(p, x, y) => setMemberMenu({ participant: p, x, y })}
          onOpenPrivateChat={openPrivateChat}
          onChangeStatus={(st) => {
            setMyStatus(st);
            emitRoomEvent('SetStatus', { status: st });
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
          onEmitSocket={(ev, payload) => emitRoomEvent(ev, payload)}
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
        <section className="lg-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" style={{ borderColor: room?.borderColor || undefined }} dir="rtl">
          <div className={`lg-head ${pmChats.length ? 'flex' : 'hidden'} lg:flex shrink-0 items-center gap-1 px-2 overflow-x-auto text-xs`}>
            <button type="button" onClick={() => setActiveTab('public')} className={`px-3 py-1 rounded-t border-b-2 font-bold ${activeTab === 'public' ? 'border-[#2596be] bg-white dark:bg-slate-900' : 'opacity-70'}`}>
              الدردشة العامة
            </button>
            {voiceConnected && Capacitor.getPlatform() !== 'android' && typeof (navigator.mediaDevices as any)?.selectAudioOutput === 'function' && (
              <button type="button" onClick={selectBrowserAudioOutput} className="px-2 py-1 rounded border text-[10px] font-bold flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5" />
                مخرج الصوت
              </button>
            )}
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
                {hasPerm('VOTE_CONTROL') && <button onClick={() => emitRoomEvent('CancelVote', { voteId: activeVote.id })} className="text-rose-500">إنهاء</button>}
              </div>
              <div className="flex flex-wrap gap-2">
                {(activeVote.options as string[]).map((opt, idx) => (
                  <button key={idx} onClick={() => emitRoomEvent('CastVote', { voteId: activeVote.id, choice: idx })} className="px-3 py-1 rounded bg-white dark:bg-slate-800 border">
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
            roomBackground={appearanceSettings.roomBackground}
            darkMode={appearanceSettings.theme === 'dark'}
            user={user}
            messages={messages}
            participants={participants}
            ignoredUsers={ignoredUsers}
            entryExitAlerts={userSettings.entryExitAlerts}
            activePmChat={activePmChat}
            messagesEndRef={messagesEndRef}
            hasDeletePerm={hasPerm('DELETE_MESSAGE')}
            onDeleteMessage={(messageId) => emitRoomEvent('DeleteMessage', { messageId })}
            onReport={setReportTarget}
          />

          {typingUsers.length > 0 && activeTab === 'public' && <div className="shrink-0 px-3 py-0.5 text-[11px] text-slate-500">{typingUsers.join('، ')} يكتب الآن...</div>}

          <div className="lg-msgbar shrink-0 p-1.5 relative">
            {showSmileys && <EmojiPicker onSelect={(code) => setText((prev) => prev + ` ${code} `)} onClose={() => setShowSmileys(false)} />}
            {myRestrictions.size > 0 && (
              <div role="status" className="mb-1.5 rounded bg-amber-500/10 px-2 py-1 text-center text-[11px] font-bold text-amber-700 dark:text-amber-300">
                إيقاف في هذه الغرفة: {[
                  myRestrictions.has('CHAT') && 'الكتابة والصور',
                  myRestrictions.has('MIC') && 'التحدث بالمايك',
                  myRestrictions.has('LISTEN') && 'سماع الصوت',
                ].filter(Boolean).join('، ')}
              </div>
            )}
            <form onSubmit={sendMessage} dir="ltr" className="flex min-w-0 items-center gap-1.5">
              <button type="button" onClick={() => void toggleTalk()} disabled={myRestrictions.has('MIC')} aria-label={micEnabled ? 'إيقاف المايك' : 'فتح المايك'} aria-pressed={micEnabled} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition ${micEnabled ? 'border-emerald-700 bg-emerald-600 text-white' : 'border-slate-500 bg-[#b7d984] text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'} disabled:opacity-40`}>
                <Mic className="h-5 w-5" />
              </button>
              <div className="relative shrink-0">
                <button type="button" onClick={() => setShowComposerTools((value) => !value)} aria-label="أدوات الرسائل" aria-expanded={showComposerTools} className={`flex h-8 w-8 items-center justify-center rounded-full bg-[#73cbd2] text-slate-900 ${showComposerTools ? 'ring-2 ring-white' : ''}`}>
                  <MoreHorizontal className="h-5 w-5" />
                </button>
                {showComposerTools && (
                  <div dir="rtl" className="absolute bottom-[calc(100%+0.45rem)] left-0 z-50 min-w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                    <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
                    {(room?.allowPictures !== false || isMod) && <button type="button" disabled={myRestrictions.has('CHAT')} onClick={() => { setShowComposerTools(false); fileInputRef.current?.click(); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-right text-xs hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"><img src="/assets/send-picture-BD6QXhNT.png" alt="" className="h-4 w-4" />إرسال صورة</button>}
                    <button type="button" onClick={() => { setPaused((value) => !value); setShowComposerTools(false); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-right text-xs hover:bg-slate-100 dark:hover:bg-slate-800"><img src="/assets/pause-chat-C6FiNIA8.png" alt="" className="h-4 w-4" />{paused ? 'متابعة المحادثة' : 'إيقاف تحديث الرسائل'}</button>
                    {hasPerm('CLEAR_CHAT') && <button type="button" onClick={() => { emitRoomEvent('ClearChat'); setShowComposerTools(false); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-right text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"><img src="/assets/clear-broom-DzfORRFV.png" alt="" className="h-4 w-4" />مسح محادثة الغرفة</button>}
                  </div>
                )}
              </div>
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (activeTab === 'public') updateTyping(e.target.value.length > 0);
                }}
                placeholder={activeTab === 'public' ? 'اكتب رسالتك هنا...' : 'اكتب رسالة خاصة...'}
                disabled={myRestrictions.has('CHAT')}
                dir="auto"
                className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-black shadow-inner outline-none focus:border-[#2596be] focus:ring-2 focus:ring-[#2596be]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {room?.smileysEnabled !== false && <button type="button" onClick={() => setShowSmileys((value) => !value)} aria-label="الوجوه التعبيرية" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-amber-500 hover:bg-amber-500/10"><Smile className="h-5 w-5" /></button>}
              <button type="submit" disabled={myRestrictions.has('CHAT')} aria-label="إرسال الرسالة" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-900 hover:bg-white/20 disabled:opacity-40">
                <img src="/assets/send-ktZL6SW6.png" alt="" className="h-5 w-5" />
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Modals */}
      <VoteModal
        open={showVoteModal}
        onClose={() => setShowVoteModal(false)}
        onStartVote={(question, options) => emitRoomEvent('StartVote', { question, options })}
      />

      <BroadcastModal
        open={showBroadcastModal}
        onClose={() => setShowBroadcastModal(false)}
        onSendBroadcast={(message) => emitRoomEvent('Broadcast', { message })}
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
          emitRoomEvent('GrantRank', {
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
            emitRoomEvent('NotifySettingsUpdated');
          }}
          onAmbientUpdated={(amb) => {
            emitRoomEvent('UpdateRoomAmbient', amb);
          }}
        />
      )}

      {showUserSettings && (
        <UserSettingsModal
          initial={userSettings}
          initialComposerSettings={composerSettings}
          onSave={(next) => {
            setUserSettings(next);
            applyLanguage(next.language);
            emitRoomEvent('SetPmPrivacy', { pmPrivacy: next.pmPrivacy });
            api.put('/users/me/settings', { showOnlineRoomToFriends: next.showOnlineRoomToFriends }).catch(() => {});
          }}
          onClose={() => setShowUserSettings(false)}
          onSaveComposerSettings={setComposerSettings}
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
            emitRoomEvent('SendGift', { receiverId: giftReceiver.id, giftId, quantity, note })
          }}
        />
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
          emitRoomEvent('TransferCoins', { receiverId: transferTarget.id, amount, note });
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
        onEmitSocket={(ev, payload) => emitRoomEvent(ev, payload)}
        onOpenRankModal={(participant, defaultPerms) => {
          setRankChoice(participant.rank === 'GUEST' ? 'MEMBER' : participant.rank);
          setRankCustomPerms(defaultPerms);
          setRankTarget(participant);
        }}
      />
    </div>
    {roomNotice && (
      <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/75 p-4" role="dialog" aria-modal="true" aria-labelledby="room-notice-title">
        <section dir="rtl" className="w-full max-w-sm rounded-2xl border border-white/15 bg-white p-6 text-center shadow-2xl dark:bg-slate-900">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-2xl dark:bg-rose-950">!</div>
          <h2 id="room-notice-title" className="mb-2 text-xl font-black">{roomNotice.title}</h2>
          <p className="mb-5 text-sm text-slate-600 dark:text-slate-300">{roomNotice.message}</p>
          <button type="button" onClick={() => navigate('/', { replace: true })} className="w-full rounded-lg bg-[#2596be] px-4 py-2.5 font-bold text-white">العودة إلى قائمة الغرف</button>
        </section>
      </div>
    )}
    {privateWarning && (
      <div className="fixed inset-0 z-[1090] flex items-center justify-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-labelledby="private-warning-title">
        <section dir="rtl" className="w-full max-w-sm rounded-2xl border border-amber-300/40 bg-white p-6 text-center shadow-2xl dark:bg-slate-900">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-2xl dark:bg-amber-950">⚠️</div>
          <h2 id="private-warning-title" className="mb-2 text-xl font-black">تحذير خاص من {privateWarning.byName || 'إدارة الغرفة'}</h2>
          <p className="mb-5 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{privateWarning.message}</p>
          <button type="button" onClick={() => setPrivateWarning(null)} className="w-full rounded-lg bg-amber-500 px-4 py-2.5 font-bold text-white">فهمت</button>
        </section>
      </div>
    )}
  </>
  );
}
