import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Server } from 'socket.io';
import { ChatService } from './chat.service';
import { VoiceService } from '../voice/voice.service';

@Injectable()
export class MicQueueService implements OnModuleInit, OnModuleDestroy {
  private micTimers = new Map<string, NodeJS.Timeout>();

  constructor(private chatService: ChatService, private voiceService: VoiceService) {}

  async onModuleInit() {
    await this.voiceService.clearParticipants(await this.chatService.getRoomIds());
  }

  onModuleDestroy() {
    for (const t of this.micTimers.values()) clearTimeout(t);
    this.micTimers.clear();
  }

  clearMicTimer(roomId: string, userId: string) {
    const key = `${roomId}:${userId}`;
    const existing = this.micTimers.get(key);
    if (existing) {
      clearTimeout(existing);
      this.micTimers.delete(key);
    }
  }

  async broadcastQueue(server: Server, roomId: string) {
    const state = await this.chatService.getMicQueueAndSpeakers(roomId);
    server.to(roomId).emit('MicQueueUpdated', { roomId, ...state });
  }

  private scheduleTimer(server: Server, roomId: string, targetUserId: string, expiresAt: Date) {
    this.clearMicTimer(roomId, targetUserId);
    const delayMs = Math.max(1000, expiresAt.getTime() - Date.now());
    const timer = setTimeout(async () => {
      const key = `${roomId}:${targetUserId}`;
      if (this.micTimers.get(key) !== timer) return;
      this.micTimers.delete(key);
      void this.expireMic(server, roomId, targetUserId).catch((error) => {
        console.error('[MicQueue] Failed to expire a mic grant; retrying shortly', roomId, targetUserId, error);
        if (!this.micTimers.has(key)) this.scheduleTimer(server, roomId, targetUserId, new Date(Date.now() + 15_000));
      });
    }, delayMs);
    this.micTimers.set(`${roomId}:${targetUserId}`, timer);
  }

  private async expireMic(server: Server, roomId: string, targetUserId: string) {
    const expired = await this.chatService.expireMicGrant(roomId, targetUserId);
    if (expired.count !== 1) {
      const current = await this.chatService.getMicParticipant(roomId, targetUserId);
      if (current?.hasMic && current.micExpiresAt) this.scheduleTimer(server, roomId, targetUserId, current.micExpiresAt);
      await this.broadcastQueue(server, roomId);
      return;
    }
    await this.voiceService.setCanPublish(roomId, targetUserId, false);
    server.to(roomId).emit('MicRevoked', { userId: targetUserId, byName: 'المؤقت التلقائي' });
    const cfg = await this.chatService.getRoomMicConfig(roomId);
    if (cfg?.micQueueAutoAdvance) {
      const nextUser = await this.chatService.popNextHandRaised(roomId);
      if (nextUser) {
        await this.grantMic(server, roomId, nextUser.userId, 'طابور المايك', false);
        return;
      }
    }
    await this.broadcastQueue(server, roomId);
  }

  async grantMic(server: Server, roomId: string, targetUserId: string, byName: string, forceUnlimited = false) {
    const cfg = await this.chatService.getRoomMicConfig(roomId);
    const limitSec = forceUnlimited ? 0 : (cfg?.micTimeLimitSeconds ?? 180);
    const expiresAt = limitSec > 0 ? new Date(Date.now() + limitSec * 1000) : null;
    const updated = await this.chatService.setMic(roomId, targetUserId, true, expiresAt);
    if (updated.count !== 1) return;
    await this.voiceService.setCanPublish(roomId, targetUserId, true);
    if (expiresAt) this.scheduleTimer(server, roomId, targetUserId, expiresAt);
    else this.clearMicTimer(roomId, targetUserId);
    server.to(roomId).emit('MicGranted', {
      userId: targetUserId,
      byName,
      micExpiresAt: expiresAt?.toISOString() || null,
      isUnlimited: !expiresAt,
    });
    await this.broadcastQueue(server, roomId);
  }

  async revokeMic(server: Server, roomId: string, targetUserId: string, byName: string) {
    this.clearMicTimer(roomId, targetUserId);
    await this.chatService.setMic(roomId, targetUserId, false, null);
    await this.voiceService.setCanPublish(roomId, targetUserId, false);
    server.to(roomId).emit('MicRevoked', { userId: targetUserId, byName });
    const cfg = await this.chatService.getRoomMicConfig(roomId);
    if (cfg?.micQueueAutoAdvance) {
      const nextUser = await this.chatService.popNextHandRaised(roomId);
      if (nextUser) {
        await this.grantMic(server, roomId, nextUser.userId, 'طابور المايك', false);
        return;
      }
    }
    await this.broadcastQueue(server, roomId);
  }

  async extendMicTime(server: Server, roomId: string, targetUserId: string, extraSeconds: number, byName: string) {
    const extra = Math.min(600, Math.max(15, Number(extraSeconds) || 60));
    const state = await this.chatService.getMicQueueAndSpeakers(roomId);
    const spk = state.speakers.find((s) => s.userId === targetUserId);
    if (!spk) return;
    const baseMs = spk.micExpiresAt ? Math.max(Date.now(), new Date(spk.micExpiresAt).getTime()) : Date.now();
    const newExpires = new Date(baseMs + extra * 1000);
    await this.chatService.extendMicExpiry(roomId, targetUserId, newExpires);
    this.scheduleTimer(server, roomId, targetUserId, newExpires);
    server.to(roomId).emit('MicTimeUpdated', {
      userId: targetUserId,
      micExpiresAt: newExpires.toISOString(),
      isUnlimited: false,
      byName,
    });
    await this.broadcastQueue(server, roomId);
  }

  async resetMicTime(server: Server, roomId: string, targetUserId: string, byName: string) {
    const cfg = await this.chatService.getRoomMicConfig(roomId);
    const limitSec = cfg?.micTimeLimitSeconds ?? 180;
    const newExpires = limitSec > 0 ? new Date(Date.now() + limitSec * 1000) : null;
    await this.chatService.extendMicExpiry(roomId, targetUserId, newExpires);
    if (newExpires) this.scheduleTimer(server, roomId, targetUserId, newExpires);
    else this.clearMicTimer(roomId, targetUserId);
    server.to(roomId).emit('MicTimeUpdated', {
      userId: targetUserId,
      micExpiresAt: newExpires?.toISOString() || null,
      isUnlimited: !newExpires,
      byName,
    });
    await this.broadcastQueue(server, roomId);
  }

  async toggleUnlimitedMic(server: Server, roomId: string, targetUserId: string, byName: string) {
    this.clearMicTimer(roomId, targetUserId);
    await this.chatService.extendMicExpiry(roomId, targetUserId, null);
    server.to(roomId).emit('MicTimeUpdated', {
      userId: targetUserId,
      micExpiresAt: null,
      isUnlimited: true,
      byName,
    });
    await this.broadcastQueue(server, roomId);
  }

  async clearAllMics(server: Server, roomId: string, byName: string) {
    const { speakers } = await this.chatService.getMicQueueAndSpeakers(roomId);
    for (const s of speakers) this.clearMicTimer(roomId, s.userId);
    await this.chatService.clearAllMics(roomId);
    await Promise.all(speakers.map((s) => this.voiceService.setCanPublish(roomId, s.userId, false)));
    server.to(roomId).emit('MicsCleared', { roomId, byName });
    await this.broadcastQueue(server, roomId);
  }
}
