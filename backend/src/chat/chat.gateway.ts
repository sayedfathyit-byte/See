import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ChatService } from './chat.service';
import { MicQueueService } from './mic-queue.service';
import { GiftsService } from '../gifts/gifts.service';

interface ConnectedClient {
  userId: string;
  username: string;
  displayName: string;
  ip: string;
  deviceId: string;
  roomId?: string;
}

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
      : process.env.NODE_ENV === 'production'
        ? false
        : ['http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5173', 'http://127.0.0.1:5174'],
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private static instance: ChatGateway | null = null;
  private clients = new Map<string, ConnectedClient>();
  private userSockets = new Map<string, Set<string>>();
  private eventTimes = new Map<string, number[]>();
  private pmPrivacy = new Map<string, string>();

  constructor(
    private jwtService: JwtService,
    private chatService: ChatService,
    private micQueue: MicQueueService,
    private giftsService: GiftsService,
  ) {
    ChatGateway.instance = this;
  }

  static isUserOnline(userId: string): boolean {
    const s = ChatGateway.instance?.userSockets.get(userId);
    return Boolean(s && s.size > 0);
  }

  static emitToUser(userId: string, event: string, payload: any) {
    const gw = ChatGateway.instance;
    if (!gw?.server) return;
    gw.server.to(`user:${userId}`).emit(event, payload);
  }

  static async emitToRoomMods(roomId: string, event: string, payload: any) {
    const gw = ChatGateway.instance;
    if (!gw?.server) return;
    const modIds = await gw.chatService.getRoomModUserIds(roomId);
    for (const modId of modIds) {
      const sockets = gw.userSockets.get(modId);
      if (!sockets) continue;
      for (const sid of sockets) {
        const c = gw.clients.get(sid);
        if (c?.roomId === roomId) {
          gw.server.to(sid).emit(event, payload);
        }
      }
    }
  }

  afterInit(server: Server) {
    server.use(async (socket: any, next) => {
      try {
        const token =
          (socket.handshake.auth?.token as string) ||
          (socket.handshake.query?.access_token as string) ||
          socket.handshake.headers?.authorization?.replace('Bearer ', '');
        if (!token) return next(new Error('Authentication token required'));

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) return next(new Error('JWT_SECRET not configured'));

        const payload = this.jwtService.verify(token, { secret: jwtSecret });
        const user = await this.chatService.getUserById(payload.sub);
        if (!user || user.isBanned) return next(new Error('User not found or banned'));

        socket.user = user;
        socket.use(([eventName]: any[], evNext: (err?: Error) => void) => {
          const now = Date.now();
          const list = (this.eventTimes.get(socket.id) || []).filter((t) => now - t < 5000);
          list.push(now);
          this.eventTimes.set(socket.id, list);
          if (list.length > 30) {
            socket.emit('Error', { code: 'RATE_LIMITED', message: `تم إرسال طلبات كثيرة (${eventName}). انتظر لحظة.` });
            return evNext(new Error('RATE_LIMITED'));
          }
          evNext();
        });
        next();
      } catch (err: any) {
        next(new Error('Authentication failed: ' + err.message));
      }
    });
  }

  handleConnection(client: any) {
    const user = client.user;
    if (!user) {
      client.disconnect();
      return;
    }
    const forwarded = client.handshake?.headers?.['x-forwarded-for'];
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : client.handshake?.address || 'unknown';
    const ip = String(rawIp).replace(/^::ffff:/, '');
    const deviceId = String(client.handshake?.auth?.deviceId || client.handshake?.headers?.['x-device-id'] || '').trim();

    this.clients.set(client.id, { userId: user.id, username: user.username, displayName: user.displayName, ip, deviceId });
    if (!this.userSockets.has(user.id)) this.userSockets.set(user.id, new Set());
    this.userSockets.get(user.id)!.add(client.id);
    client.join(`user:${user.id}`);
  }

  async handleDisconnect(client: Socket) {
    const info = this.clients.get(client.id);
    this.eventTimes.delete(client.id);
    if (!info) return;
    this.clients.delete(client.id);
    const sockets = this.userSockets.get(info.userId);
    if (sockets) {
      sockets.delete(client.id);
      if (sockets.size === 0) this.userSockets.delete(info.userId);
    }
    if (info.roomId) {
      const leftRoomId = info.roomId;
      info.roomId = undefined;
      this.micQueue.clearMicTimer(leftRoomId, info.userId);
      await this.chatService.logRoomPresence(leftRoomId, info.userId, 'ROOM_LEAVE', info.ip, info.deviceId);
      await this.chatService.leaveRoom(leftRoomId, info.userId);
      this.server.to(leftRoomId).emit('ParticipantLeft', { roomId: leftRoomId, userId: info.userId });
      await this.micQueue.broadcastQueue(this.server, leftRoomId);
    }
  }

  @SubscribeMessage('JoinRoom')
  async handleJoinRoom(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; password?: string }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    try {
      if (info.roomId && info.roomId !== data.roomId) {
        client.leave(info.roomId);
        await this.chatService.logRoomPresence(info.roomId, info.userId, 'ROOM_LEAVE', info.ip);
        await this.chatService.leaveRoom(info.roomId, info.userId);
        this.server.to(info.roomId).emit('ParticipantLeft', { roomId: info.roomId, userId: info.userId });
      }
      const participant = await this.chatService.joinRoom(data.roomId, info.userId, data.password, info.ip, info.deviceId);
      info.roomId = data.roomId;
      client.join(data.roomId);
      await this.chatService.logRoomPresence(data.roomId, info.userId, 'ROOM_ENTER', info.ip, info.deviceId);
      client.emit('RoomJoined', { roomId: data.roomId, participant });
      client.to(data.roomId).emit('ParticipantJoined', { roomId: data.roomId, participant });
      const micState = await this.chatService.getMicQueueAndSpeakers(data.roomId);
      client.emit('MicQueueUpdated', { roomId: data.roomId, ...micState });
    } catch (err: any) {
      client.emit('RoomError', { message: err.message || 'تعذر دخول الغرفة' });
    }
  }

  @SubscribeMessage('LeaveRoom')
  async handleLeaveRoom(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    client.leave(data.roomId);
    await this.chatService.logRoomPresence(data.roomId, info.userId, 'ROOM_LEAVE', info.ip);
    await this.chatService.leaveRoom(data.roomId, info.userId);
    if (info.roomId === data.roomId) info.roomId = undefined;
    this.server.to(data.roomId).emit('ParticipantLeft', { roomId: data.roomId, userId: info.userId });
  }

  private sanitizeStyle(style: any) {
    if (!style || typeof style !== 'object') return undefined;
    const out: Record<string, any> = {};
    if (typeof style.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(style.color.trim())) {
      out.color = style.color.trim();
    }
    if (typeof style.size === 'number' && Number.isFinite(style.size)) {
      out.size = Math.min(28, Math.max(10, Math.round(style.size)));
    }
    if (typeof style.bold === 'boolean') out.bold = style.bold;
    if (typeof style.italic === 'boolean') out.italic = style.italic;
    if (typeof style.underline === 'boolean') out.underline = style.underline;
    return Object.keys(out).length > 0 ? out : undefined;
  }

  @SubscribeMessage('SendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; text: string; style?: any; imageId?: string },
  ) {
    const info = this.clients.get(client.id);
    if (!info || (!data.text?.trim() && !data.imageId)) return;
    if (await this.chatService.isUserMuted(data.roomId, info.userId)) {
      client.emit('Error', { message: 'أنت مكتوم حالياً ولا يمكنك إرسال رسائل.' });
      return;
    }

    const filters = await this.chatService.getRoomFilters(data.roomId);
    if (data.imageId && filters && !filters.allowPictures) {
      client.emit('Error', { message: 'إرسال الصور غير مسموح في هذه الغرفة.' });
      return;
    }

    let filteredText = (data.text || '').trim();
    if (filters?.disableLinks && /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9-]+\.(com|net|org|io|me|info|biz|xyz|app|site|online)\b)/i.test(filteredText)) {
      client.emit('RoomError', { message: 'روابط المواقع والإعلانات ممنوعة في هذه الغرفة' });
      return;
    }
    if (filters?.bannedWords) {
      for (const w of filters.bannedWords.split(',').map((s) => s.trim()).filter(Boolean)) {
        filteredText = filteredText.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '***');
      }
    }

    const message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      roomId: data.roomId,
      userId: info.userId,
      username: info.username,
      sender: { id: info.userId, username: info.username, displayName: info.displayName },
      text: filteredText,
      style: this.sanitizeStyle(data.style),
      imageId: data.imageId || null,
      createdAt: new Date().toISOString(),
    };
    this.server.to(data.roomId).emit('RoomMessage', message);
  }

  @SubscribeMessage('SendPrivateMessage')
  async handleSendPrivateMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { receiverId: string; text: string; style?: any; imageId?: string },
  ) {
    const info = this.clients.get(client.id);
    if (!info || (!data.text?.trim() && !data.imageId)) return;
    const privacy = this.pmPrivacy.get(data.receiverId) || 'EVERYONE';
    if (privacy === 'NONE') {
      client.emit('Error', { message: 'هذا العضو أغلق استقبال الرسائل الخاصة.' });
      return;
    }
    if (privacy === 'MEMBERS_AND_MODS' && info.username.startsWith('guest_')) {
      client.emit('Error', { message: 'هذا العضو يقبل الرسائل الخاصة من الأعضاء والمشرفين فقط.' });
      return;
    }

    const msg = {
      id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      senderId: info.userId,
      senderName: info.username,
      receiverId: data.receiverId,
      text: (data.text || '').trim(),
      style: this.sanitizeStyle(data.style),
      imageId: data.imageId || null,
      createdAt: new Date().toISOString(),
    };
    const targetSockets = this.userSockets.get(data.receiverId);
    if (targetSockets) {
      for (const sid of targetSockets) this.server.to(sid).emit('PrivateMessage', msg);
    }
    client.emit('PrivateMessage', msg);
  }

  @SubscribeMessage('SetTyping')
  handleSetTyping(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; isTyping: boolean }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    client.to(data.roomId).emit('ParticipantTyping', { userId: info.userId, displayName: info.displayName, isTyping: data.isTyping });
  }

  @SubscribeMessage('RaiseHand')
  async handleRaiseHand(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    await this.chatService.setHandRaised(data.roomId, info.userId, true);
    this.server.to(data.roomId).emit('HandRaised', { userId: info.userId });
    await this.micQueue.broadcastQueue(this.server, data.roomId);
  }

  @SubscribeMessage('LowerHand')
  async handleLowerHand(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId?: string }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    let targetId = info.userId;
    if (data.targetUserId && data.targetUserId !== info.userId) {
      if (!(await this.hasPermission(data.roomId, info.userId, 'MIC_CONTROL'))) return;
      targetId = data.targetUserId;
    }
    await this.chatService.setHandRaised(data.roomId, targetId, false);
    this.server.to(data.roomId).emit('HandLowered', { userId: targetId });
    await this.micQueue.broadcastQueue(this.server, data.roomId);
  }

  private async hasPermission(roomId: string, actorId: string, permission: string): Promise<boolean> {
    return this.chatService.hasPermission(roomId, actorId, permission);
  }

  private findTargetNetworkInfo(roomId: string, targetUserId: string): { ip?: string; deviceId?: string } {
    const sockets = this.userSockets.get(targetUserId);
    if (!sockets) return {};
    for (const sid of sockets) {
      const c = this.clients.get(sid);
      if (c && c.roomId === roomId) return { ip: c.ip, deviceId: c.deviceId };
    }
    return {};
  }

  @SubscribeMessage('GrantMic')
  async handleGrantMic(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId?: string }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    const targetId = data.targetUserId || info.userId;
    const isSelf = targetId === info.userId;
    const cfg = await this.chatService.getRoomMicConfig(data.roomId);
    if (!isSelf) {
      if (!(await this.hasPermission(data.roomId, info.userId, 'MIC_CONTROL'))) return;
    } else {
      const canMod = await this.hasPermission(data.roomId, info.userId, 'MIC_CONTROL');
      if (!canMod && cfg?.whoCanSpeak !== 'EVERYONE') {
        client.emit('RoomError', { message: 'التحدث بالمايك مقيد في هذه الغرفة، ارفع يدك أولاً' });
        return;
      }
      const { speakers } = await this.chatService.getMicQueueAndSpeakers(data.roomId);
      const maxMics = cfg?.maxConcurrentMics ?? 4;
      if (!speakers.some((s) => s.userId === targetId) && speakers.length >= maxMics) {
        client.emit('RoomError', { message: `عدد المايكات ممتلئ (${maxMics})، ارفع يدك للدخول في الطابور` });
        return;
      }
    }
    await this.micQueue.grantMic(this.server, data.roomId, targetId, info.displayName, false);
  }

  @SubscribeMessage('RevokeMic')
  async handleRevokeMic(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId?: string }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    const targetId = data.targetUserId || info.userId;
    const isSelf = targetId === info.userId;
    if (!isSelf) {
      if (!(await this.hasPermission(data.roomId, info.userId, 'MIC_CONTROL'))) return;
      if (!(await this.chatService.canModerateTarget(data.roomId, info.userId, targetId))) return;
    }
    await this.micQueue.revokeMic(this.server, data.roomId, targetId, info.displayName);
  }

  @SubscribeMessage('ExtendMicTime')
  async handleExtendMicTime(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId: string; extraSeconds?: number }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'MIC_CONTROL'))) return;
    await this.micQueue.extendMicTime(this.server, data.roomId, data.targetUserId, data.extraSeconds ?? 60, info.displayName);
  }

  @SubscribeMessage('ResetMicTime')
  async handleResetMicTime(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'MIC_CONTROL'))) return;
    await this.micQueue.resetMicTime(this.server, data.roomId, data.targetUserId, info.displayName);
  }

  @SubscribeMessage('ToggleUnlimitedMic')
  async handleToggleUnlimitedMic(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'MIC_CONTROL'))) return;
    await this.micQueue.toggleUnlimitedMic(this.server, data.roomId, data.targetUserId, info.displayName);
  }

  @SubscribeMessage('MicClear')
  async handleMicClear(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'MIC_CLEAR'))) return;
    await this.micQueue.clearAllMics(this.server, data.roomId, info.displayName);
  }

  @SubscribeMessage('UpdateRoomAmbient')
  async handleUpdateRoomAmbient(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; ambientAudioUrl?: string; ambientAudioTitle?: string; isAmbientPlaying?: boolean },
  ) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'MANAGE_ROOM'))) return;
    const updated = await this.chatService.updateRoomAmbient(data.roomId, data);
    this.server.to(data.roomId).emit('RoomAmbientUpdated', {
      roomId: data.roomId,
      ambientAudioUrl: updated.ambientAudioUrl,
      ambientAudioTitle: updated.ambientAudioTitle,
      isAmbientPlaying: updated.isAmbientPlaying,
      byName: info.displayName,
    });
  }

  @SubscribeMessage('Mute')
  async handleMute(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId: string; isMuted: boolean }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'MUTE'))) return;
    if (!(await this.chatService.canModerateTarget(data.roomId, info.userId, data.targetUserId))) {
      client.emit('RoomError', { message: 'لا يمكنك كتم مالك الغرفة أو من هو أعلى منك رتبة' });
      return;
    }
    await this.chatService.setMuted(data.roomId, info.userId, data.targetUserId, data.isMuted, info.ip, info.displayName);
    this.server.to(data.roomId).emit('ParticipantMuted', { userId: data.targetUserId, isMuted: data.isMuted, byName: info.displayName });
  }

  @SubscribeMessage('Kick')
  async handleKick(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'KICK'))) return;
    if (!(await this.chatService.canModerateTarget(data.roomId, info.userId, data.targetUserId))) {
      client.emit('RoomError', { message: 'لا يمكنك طرد مالك الغرفة أو من هو أعلى منك رتبة' });
      return;
    }
    await this.chatService.kickUser(data.roomId, info.userId, data.targetUserId, info.ip, info.displayName);
    this.server.to(data.roomId).emit('ParticipantKicked', { userId: data.targetUserId, byName: info.displayName });
    const targetSockets = this.userSockets.get(data.targetUserId);
    if (targetSockets) {
      for (const sid of targetSockets) {
        const cInfo = this.clients.get(sid);
        if (cInfo && cInfo.roomId === data.roomId) cInfo.roomId = undefined;
        const s = this.server.sockets.sockets.get(sid);
        if (s) {
          s.leave(data.roomId);
          s.emit('Kicked', { roomId: data.roomId, byName: info.displayName });
          s.disconnect(true);
        }
      }
    }
  }

  @SubscribeMessage('Ban')
  async handleBan(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; targetUserId: string; reason?: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'BAN'))) return;
    if (!(await this.chatService.canModerateTarget(data.roomId, info.userId, data.targetUserId))) {
      client.emit('RoomError', { message: 'لا يمكنك حظر مالك الغرفة أو من هو أعلى منك رتبة' });
      return;
    }
    const targetNet = this.findTargetNetworkInfo(data.roomId, data.targetUserId);
    await this.chatService.banUser(data.roomId, info.userId, data.targetUserId, data.reason, info.ip, info.displayName, targetNet.ip, targetNet.deviceId);
    this.server.to(data.roomId).emit('ParticipantBanned', { userId: data.targetUserId, reason: data.reason, byName: info.displayName });
    const targetSockets = this.userSockets.get(data.targetUserId);
    if (targetSockets) {
      for (const sid of targetSockets) {
        const cInfo = this.clients.get(sid);
        if (cInfo && cInfo.roomId === data.roomId) cInfo.roomId = undefined;
        const s = this.server.sockets.sockets.get(sid);
        if (s) {
          s.leave(data.roomId);
          s.disconnect(true);
        }
      }
    }
  }

  @SubscribeMessage('LockRoom')
  async handleLockRoom(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'LOCK_ROOM'))) return;
    await this.chatService.setRoomLock(data.roomId, true);
    this.server.to(data.roomId).emit('RoomLocked', { roomId: data.roomId });
  }

  @SubscribeMessage('UnlockRoom')
  async handleUnlockRoom(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'LOCK_ROOM'))) return;
    await this.chatService.setRoomLock(data.roomId, false);
    this.server.to(data.roomId).emit('RoomUnlocked', { roomId: data.roomId });
  }

  @SubscribeMessage('ClearChat')
  async handleClearChat(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'CLEAR_CHAT'))) return;
    await this.chatService.clearChat(data.roomId);
    this.server.to(data.roomId).emit('ChatCleared', { roomId: data.roomId, byName: info.displayName });
  }

  @SubscribeMessage('DeleteMessage')
  async handleDeleteMessage(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; messageId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'DELETE_MESSAGE'))) return;
    await this.chatService.deleteMessage(data.roomId, data.messageId);
    this.server.to(data.roomId).emit('MessageDeleted', { messageId: data.messageId });
  }

  @SubscribeMessage('GrantRank')
  async handleGrantRank(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; targetUserId: string; rank: string; password?: string; permissions?: string[] | null },
  ) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'GRANT_RANK'))) return;
    if (['ROOT', 'OWNER'].includes(data.rank)) {
      client.emit('RoomError', { message: 'رتبة الروت تُمنح من إدارة الشات فقط' });
      return;
    }
    if (!(await this.chatService.canModerateTarget(data.roomId, info.userId, data.targetUserId))) {
      client.emit('RoomError', { message: 'لا يمكنك تعديل رتبة مالك الغرفة أو من هو أعلى منك رتبة' });
      return;
    }
    const actorRank = await this.chatService.getUserRoomRank(data.roomId, info.userId);
    if (this.chatService.getRankPower(data.rank) >= this.chatService.getRankPower(actorRank)) {
      client.emit('RoomError', { message: 'لا يمكنك منح رتبة مساوية أو أعلى من رتبتك' });
      return;
    }
    try {
      const permissions = await this.chatService.setRank(
        data.roomId,
        data.targetUserId,
        data.rank,
        data.password,
        data.permissions,
        info.userId,
        info.ip,
        info.displayName,
      );
      this.server.to(data.roomId).emit('RankUpdated', { userId: data.targetUserId, rank: data.rank, permissions });
    } catch (err: any) {
      client.emit('RoomError', { message: err.message || 'تعذر تغيير الرتبة' });
    }
  }

  @SubscribeMessage('StartVote')
  async handleStartVote(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; question: string; options: string[] }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'VOTE_CONTROL'))) return;
    const vote = await this.chatService.createVote(data.roomId, data.question, data.options);
    this.server.to(data.roomId).emit('VoteStarted', vote);
  }

  @SubscribeMessage('CastVote')
  async handleCastVote(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; voteId: string; choice: number }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    const vote = await this.chatService.castVote(data.voteId, info.userId, data.choice);
    this.server.to(data.roomId).emit('VoteUpdated', vote);
  }

  @SubscribeMessage('CancelVote')
  async handleCancelVote(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; voteId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'VOTE_CONTROL'))) return;
    await this.chatService.cancelVote(data.voteId);
    this.server.to(data.roomId).emit('VoteCancelled', { voteId: data.voteId });
  }

  @SubscribeMessage('Broadcast')
  async handleBroadcast(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; message: string }) {
    const info = this.clients.get(client.id);
    if (!info || !data.message?.trim() || !(await this.hasPermission(data.roomId, info.userId, 'BROADCAST'))) return;
    this.server.to(data.roomId).emit('SystemBroadcast', {
      senderName: info.displayName,
      message: data.message.trim(),
      createdAt: new Date().toISOString(),
    });
  }

  @SubscribeMessage('SendGift')
  async handleSendGift(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; receiverId: string; giftId: string; quantity?: number; note?: string },
  ) {
    const info = this.clients.get(client.id);
    if (!info) return;
    if (info.username.startsWith('guest_')) {
      client.emit('RoomError', { message: 'سجّل أو امتلك حساباً للإرسال' });
      return;
    }
    try {
      const log: any = await this.giftsService.sendGift(info.userId, data.receiverId, data.roomId, data.giftId, data.quantity ?? 1, data.note);
      const gift = log.gift;
      this.server.to(data.roomId).emit('GiftReceived', {
        gift: {
          id: gift?.id || data.giftId,
          name: gift?.nameAr || 'هدية',
          tier: gift?.category || 'classic',
          icon: gift?.iconUrl || '🎁',
          lottieUrl: gift?.lottieUrl || null,
          durationMs: gift?.durationMs || 2000,
        },
        sender: { id: info.userId, username: info.displayName },
        receiver: { id: data.receiverId, username: log.receiver?.displayName || 'عضو' },
        senderId: info.userId,
        receiverId: data.receiverId,
        giftId: data.giftId,
        byName: info.displayName,
        toName: log.receiver?.displayName,
        quantity: log.quantity,
        giftName: gift?.nameAr,
        animation: gift?.category,
        note: log.note,
      });
      const senderBalance = await this.giftsService.getBalance(info.userId);
      const receiverBalance = await this.giftsService.getBalance(data.receiverId);
      client.emit('WalletUpdated', { newBalance: senderBalance.coinsBalance, reason: 'send' });
      const targetSockets = this.userSockets.get(data.receiverId);
      if (targetSockets) {
        for (const sid of targetSockets) {
          this.server.to(sid).emit('WalletUpdated', { newBalance: receiverBalance.coinsBalance, reason: 'receive' });
        }
      }
    } catch (err: any) {
      client.emit('RoomError', { message: err.message || 'تعذر إرسال الهدية' });
    }
  }

  @SubscribeMessage('TransferCoins')
  async handleTransferCoins(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; receiverId: string; amount: number; note?: string },
  ) {
    const info = this.clients.get(client.id);
    if (!info) return;
    try {
      const res = await this.giftsService.transferCoinsToRoomMod(info.userId, data.roomId, data.receiverId, data.amount, data.note);
      client.emit('WalletUpdated', { newBalance: res.senderBalance, reason: 'transfer_send' });
      const targetSockets = this.userSockets.get(data.receiverId);
      if (targetSockets) {
        for (const sid of targetSockets) {
          this.server.to(sid).emit('WalletUpdated', { newBalance: res.receiverBalance, reason: 'transfer_receive' });
        }
      }
      this.server.to(data.roomId).emit('CoinsTransferred', {
        senderId: info.userId,
        senderName: res.senderName,
        receiverId: data.receiverId,
        receiverName: res.receiverName,
        amount: res.amount,
      });
    } catch (err: any) {
      client.emit('RoomError', { message: err.message || 'تعذر تحويل العملات' });
    }
  }

  @SubscribeMessage('SetStatus')
  handleSetStatus(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; status: string }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    this.server.to(data.roomId).emit('ParticipantStatusUpdated', { userId: info.userId, status: data.status });
  }

  @SubscribeMessage('SetPmPrivacy')
  handleSetPmPrivacy(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; pmPrivacy: 'EVERYONE' | 'MEMBERS_AND_MODS' | 'NONE' }) {
    const info = this.clients.get(client.id);
    if (!info) return;
    this.pmPrivacy.set(info.userId, data.pmPrivacy);
    this.server.to(data.roomId).emit('ParticipantPmPrivacyUpdated', { userId: info.userId, pmPrivacy: data.pmPrivacy });
  }

  @SubscribeMessage('NotifySettingsUpdated')
  async handleNotifySettingsUpdated(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    const info = this.clients.get(client.id);
    if (!info || !(await this.hasPermission(data.roomId, info.userId, 'MANAGE_ROOM'))) return;
    this.server.to(data.roomId).emit('RoomSettingsUpdated', { roomId: data.roomId, byName: info.displayName });
  }
}
