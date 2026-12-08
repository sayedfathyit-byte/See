import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';

export const ALL_PERMISSIONS = [
  'MUTE',
  'KICK',
  'BAN',
  'MIC_CONTROL',
  'MIC_CLEAR',
  'LOCK_ROOM',
  'CLEAR_CHAT',
  'DELETE_MESSAGE',
  'BROADCAST',
  'VOTE_CONTROL',
  'GRANT_RANK',
  'MANAGE_ROOM',
] as const;

export const DEFAULT_RANK_PERMISSIONS: Record<string, string[]> = {
  OWNER: [...ALL_PERMISSIONS],
  MASTER_ROOT: [...ALL_PERMISSIONS],
  ROOT: [...ALL_PERMISSIONS],
  SUPER_ADMIN: ['MUTE', 'KICK', 'BAN', 'MIC_CONTROL', 'MIC_CLEAR', 'LOCK_ROOM', 'CLEAR_CHAT', 'DELETE_MESSAGE', 'BROADCAST', 'VOTE_CONTROL'],
  ADMIN: ['MUTE', 'KICK', 'MIC_CONTROL', 'DELETE_MESSAGE'],
  MEMBER: [],
  GUEST: [],
};

export function resolvePermissions(rank: string, rawPermissions?: string | null): string[] {
  if (rank === 'OWNER') return [...ALL_PERMISSIONS];
  if (typeof rawPermissions === 'string') {
    try {
      const parsed = JSON.parse(rawPermissions);
      if (Array.isArray(parsed)) return parsed.filter((p) => typeof p === 'string');
    } catch {}
  }
  return DEFAULT_RANK_PERMISSIONS[rank] || [];
}

const RANK_POWER: Record<string, number> = {
  OWNER: 100,
  MASTER_ROOT: 90,
  ROOT: 80,
  SUPER_ADMIN: 60,
  ADMIN: 40,
  MEMBER: 20,
  GUEST: 0,
};

const USER_SELECT = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  avatarIndex: true,
  countryCode: true,
  nameBadge: true,
  photoUrl: true,
  bannerUrl: true,
  bio: true,
  mood: true,
} as const;

@Injectable()
export class ChatService implements OnModuleInit, OnModuleDestroy {
  private kickedCooldowns = new Map<string, number>();
  private guestCleanupTimer?: NodeJS.Timeout;

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    // Room presence and mic grants are ephemeral; clear stale rows left by a process restart.
    await this.prisma.roomParticipant.deleteMany();
    this.cleanupOldGuests().catch(() => {});
    this.guestCleanupTimer = setInterval(() => {
      this.cleanupOldGuests().catch(() => {});
    }, 60 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.guestCleanupTimer) clearInterval(this.guestCleanupTimer);
  }

  async cleanupOldGuests() {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await this.prisma.user.deleteMany({
      where: {
        username: { startsWith: 'guest_' },
        createdAt: { lt: cutoff },
        roomParticipants: { none: {} },
        roomAccounts: { none: {} },
      },
    });
  }

  getRankPower(rank: string): number {
    return RANK_POWER[rank] ?? 0;
  }

  async getUserById(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        avatarIndex: true,
        countryCode: true,
        nameBadge: true,
        photoUrl: true,
        bannerUrl: true,
        globalRole: true,
        isBanned: true,
      },
    });
  }

  async getRoomFilters(roomId: string) {
    return this.prisma.room.findUnique({
      where: { id: roomId },
      select: { bannedWords: true, disableLinks: true, allowPictures: true, whoCanSendPm: true },
    });
  }

  async isUserMuted(roomId: string, userId: string): Promise<boolean> {
    const p = await this.prisma.roomParticipant.findUnique({
      where: { roomId_userId: { roomId, userId } },
      select: { isMuted: true },
    });
    return Boolean(p?.isMuted);
  }

  async getRoomRestrictions(roomId: string, userId: string): Promise<string[]> {
    const rows = await this.prisma.roomRestriction.findMany({
      where: { roomId, userId },
      select: { type: true },
    });
    return rows.map((row) => row.type);
  }

  async hasRoomRestriction(roomId: string, userId: string, type: 'CHAT' | 'MIC' | 'LISTEN') {
    const count = await this.prisma.roomRestriction.count({ where: { roomId, userId, type } });
    return count > 0;
  }

  async updateRoomRestrictions(roomId: string, actorId: string, targetUserId: string, types: string[], actorName?: string) {
    const allowed = new Set(['CHAT', 'MIC', 'LISTEN']);
    const normalized = [...new Set(types.filter((type) => allowed.has(type)))];
    const target = await this.prisma.user.findUnique({ where: { id: targetUserId }, select: { username: true } });
    if (!target) throw new Error('المستخدم غير موجود');
    await this.prisma.$transaction(async (tx) => {
      await tx.roomRestriction.deleteMany({ where: { roomId, userId: targetUserId } });
      if (normalized.length) {
        await tx.roomRestriction.createMany({
          data: normalized.map((type) => ({ roomId, userId: targetUserId, issuerId: actorId, type })),
        });
      }
      if (normalized.includes('MIC')) {
        await tx.roomParticipant.updateMany({ where: { roomId, userId: targetUserId }, data: { handRaised: false, handRaisedAt: null } });
      }
      await tx.roomAuditLog.create({
        data: {
          roomId,
          actorId,
          targetId: targetUserId,
          action: 'UPDATE_RESTRICTIONS',
          details: JSON.stringify({ actorName, targetName: target.username, restrictions: normalized }),
        },
      });
    });
    return normalized;
  }

  async logRoomWarning(roomId: string, actorId: string, targetUserId: string, message: string, actorName?: string) {
    await this.prisma.roomAuditLog.create({
      data: {
        roomId,
        actorId,
        targetId: targetUserId,
        action: 'WARN_USER',
        details: JSON.stringify({ actorName, message }),
      },
    });
  }

  async getUserRoomRank(roomId: string, userId: string): Promise<string> {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (room?.ownerUserId === userId) return 'OWNER';
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user?.globalRole === 'SUPER_ADMIN') return 'OWNER';
    const account = await this.prisma.roomAccount.findUnique({
      where: { roomId_userId: { roomId, userId } },
    });
    if (account?.rank) return account.rank;
    return 'GUEST';
  }

  async getUserRoomPermissions(roomId: string, userId: string): Promise<{ rank: string; permissions: string[] }> {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (room?.ownerUserId === userId) return { rank: 'OWNER', permissions: [...ALL_PERMISSIONS] };
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user?.globalRole === 'SUPER_ADMIN') return { rank: 'OWNER', permissions: [...ALL_PERMISSIONS] };
    const account = await this.prisma.roomAccount.findUnique({
      where: { roomId_userId: { roomId, userId } },
    });
    const rank = account?.rank || 'GUEST';
    return { rank, permissions: resolvePermissions(rank, account?.permissions) };
  }

  async hasPermission(roomId: string, userId: string, permission: string): Promise<boolean> {
    const { permissions } = await this.getUserRoomPermissions(roomId, userId);
    return permissions.includes(permission);
  }

  async joinRoom(roomId: string, userId: string, password?: string, ip?: string, deviceId?: string) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room || !room.isActive) throw new Error('الغرفة غير موجودة');

    const existingPresence = await this.prisma.roomParticipant.findUnique({
      where: { roomId_userId: { roomId, userId } },
      select: { id: true },
    });
    if (!existingPresence) {
      const onlineCount = await this.prisma.roomParticipant.count({ where: { roomId } });
      if (onlineCount >= room.capacity) throw new Error('الغرفة ممتلئة حالياً');
    }

    const banFilters: any[] = [{ userId }];
    if (ip && ip !== 'unknown') banFilters.push({ ipAddress: ip });
    if (deviceId) banFilters.push({ deviceId });

    const ban = await this.prisma.roomBan.findFirst({
      where: {
        roomId,
        OR: banFilters,
        AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }],
      },
    });
    if (ban) throw new Error(`أنت محظور من هذه الغرفة${ban.reason ? ': ' + ban.reason : ''}`);

    const kickKey = `${roomId}:${userId}`;
    this.kickedCooldowns.delete(kickKey);

    const joiningUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { username: true, displayName: true },
    });
    const wantedNames = new Set(
      [joiningUser?.displayName, joiningUser?.username]
        .filter((n): n is string => Boolean(n && n.trim()))
        .map((n) => n.trim().toLowerCase()),
    );
    if (wantedNames.size > 0) {
      const nameSearch = [...wantedNames].map((name) => ({
        OR: [{ username: { contains: name } }, { displayName: { contains: name } }],
      }));
      const existingParticipants = await this.prisma.roomParticipant.findMany({
        where: { roomId, userId: { not: userId }, user: { is: { OR: nameSearch.flatMap((filter) => filter.OR) } } },
        include: { user: { select: { username: true, displayName: true } } },
      });
      for (const ep of existingParticipants) {
        const d = ep.user?.displayName?.trim().toLowerCase();
        const u = ep.user?.username?.trim().toLowerCase();
        if ((d && wantedNames.has(d)) || (u && wantedNames.has(u))) {
          throw new Error('هذا الاسم متواجد حالياً داخل الغرفة، يرجى اختيار اسم آخر');
        }
      }
      const roomAccounts = await this.prisma.roomAccount.findMany({
        where: {
          roomId,
          userId: { not: userId },
          OR: [
            ...[...wantedNames].map((name) => ({ username: { contains: name } })),
            { user: { is: { OR: [...wantedNames].map((name) => ({ displayName: { contains: name } })) } } },
          ],
        },
        include: { user: { select: { username: true, displayName: true } } },
      });
      for (const acc of roomAccounts) {
        const accName = acc.username?.trim().toLowerCase();
        const accDisp = acc.user?.displayName?.trim().toLowerCase();
        if ((accName && wantedNames.has(accName)) || (accDisp && wantedNames.has(accDisp))) {
          throw new Error('هذا الاسم محجوز لأحد مشرفي الغرفة ولا يمكن الدخول به');
        }
      }
      const profileOwners = await this.prisma.user.findMany({
        where: {
          id: { not: userId },
          nameBadge: { in: ['ROYAL', 'GOLD', 'SILVER'] },
          OR: [...wantedNames].flatMap((name) => [
            { username: { contains: name } },
            { displayName: { contains: name } },
          ]),
        },
        select: { username: true, displayName: true },
      });
      for (const owner of profileOwners) {
        const oUser = owner.username?.trim().toLowerCase();
        const oDisp = owner.displayName?.trim().toLowerCase();
        if ((oUser && wantedNames.has(oUser)) || (oDisp && wantedNames.has(oDisp))) {
          throw new Error('هذا الاسم محجوز لصاحب ملف شخصي ولا يمكن الدخول به');
        }
      }
    }

    const { rank, permissions } = await this.getUserRoomPermissions(roomId, userId);
    const ownAccount = await this.prisma.roomAccount.findUnique({
      where: { roomId_userId: { roomId, userId } },
    });
    if (ownAccount?.isMachineLocked) {
      if (!ownAccount.lockedDeviceId && !ownAccount.lockedIp) {
        await this.prisma.roomAccount.update({
          where: { id: ownAccount.id },
          data: { lockedDeviceId: deviceId || undefined, lockedIp: ip || undefined },
        });
      } else {
        const deviceOk = !ownAccount.lockedDeviceId || (deviceId && ownAccount.lockedDeviceId === deviceId);
        const ipOk = !ownAccount.lockedIp || (ip && ownAccount.lockedIp === ip);
        if (!deviceOk || !ipOk) {
          throw new Error('هذا الحساب مقفل على جهاز صاحبه والـ IP المسجل ولا يمكن الدخول به من هذا الجهاز');
        }
      }
    }

    if (room.isLocked && rank === 'GUEST') {
      throw new Error('الغرفة مقفلة حالياً');
    }
    if (room.roomPassword && rank === 'GUEST') {
      const ok = room.roomPassword.startsWith('$2')
        ? await bcrypt.compare(password || '', room.roomPassword)
        : room.roomPassword === password;
      if (!ok) throw new Error('كلمة مرور الغرفة غير صحيحة');
    }

    const permissionsJson = ownAccount?.permissions ?? null;
    const participant = await this.prisma.roomParticipant.upsert({
      where: { roomId_userId: { roomId, userId } },
      update: { rank, permissions: permissionsJson },
      create: { roomId, userId, rank, permissions: permissionsJson },
      include: { user: { select: USER_SELECT } },
    });
    const restrictions = await this.getRoomRestrictions(roomId, userId);
    return { ...participant, permissions, restrictions, isMasterGirl: Boolean(ownAccount?.isMasterGirl) };
  }

  async leaveRoom(roomId: string, userId: string) {
    await this.prisma.roomParticipant.deleteMany({ where: { roomId, userId } });
  }

  async touchParticipant(roomId: string, userId: string) {
    await this.prisma.roomParticipant.updateMany({ where: { roomId, userId }, data: { joinedAt: new Date() } });
  }

  async getRoomIds() {
    const rooms = await this.prisma.room.findMany({ select: { id: true } });
    return rooms.map((room) => room.id);
  }

  async getMicParticipant(roomId: string, userId: string) {
    if (typeof userId !== 'string' || !userId) return null;
    return this.prisma.roomParticipant.findUnique({
      where: { roomId_userId: { roomId, userId } },
      select: { hasMic: true, isMuted: true, handRaised: true, micExpiresAt: true },
    });
  }

  async hasRoomParticipant(roomId: string, userId: string) {
    if (typeof userId !== 'string' || !userId) return false;
    return (await this.prisma.roomParticipant.count({ where: { roomId, userId } })) > 0;
  }

  async logRoomPresence(roomId: string, userId: string, action: 'ROOM_ENTER' | 'ROOM_LEAVE', ip: string, deviceId?: string) {
    try {
      const [user, rank] = await Promise.all([
        this.prisma.user.findUnique({ where: { id: userId }, select: { username: true, displayName: true } }),
        this.getUserRoomRank(roomId, userId),
      ]);
      await this.prisma.roomAuditLog.create({
        data: {
          roomId,
          actorId: userId,
          action,
          ipAddress: ip,
          details: JSON.stringify({ username: user?.username, displayName: user?.displayName, rank, ip, deviceId }),
        },
      });
    } catch {}
  }

  async canModerateTarget(roomId: string, actorId: string, targetUserId: string): Promise<boolean> {
    if (actorId === targetUserId) return false;
    const room = await this.prisma.room.findUnique({ where: { id: roomId }, select: { ownerUserId: true } });
    if (room?.ownerUserId === targetUserId) return false;
    const [actorRank, targetRank] = await Promise.all([
      this.getUserRoomRank(roomId, actorId),
      this.getUserRoomRank(roomId, targetUserId),
    ]);
    if (targetRank === 'OWNER') return false;
    return this.getRankPower(actorRank) > this.getRankPower(targetRank);
  }

  async setHandRaised(roomId: string, userId: string, handRaised: boolean) {
    return this.prisma.roomParticipant.updateMany({
      where: { roomId, userId },
      data: { handRaised, handRaisedAt: handRaised ? new Date() : null },
    });
  }

  async setMic(roomId: string, targetUserId: string, hasMic: boolean, micExpiresAt: Date | null = null) {
    if (typeof targetUserId !== 'string' || !targetUserId) return { count: 0 };
    return this.prisma.roomParticipant.updateMany({
      where: { roomId, userId: targetUserId },
      data: {
        hasMic,
        micGrantedAt: hasMic ? new Date() : null,
        micExpiresAt: hasMic ? micExpiresAt : null,
        ...(hasMic ? { handRaised: false, handRaisedAt: null } : {}),
      },
    });
  }

  async expireMicGrant(roomId: string, targetUserId: string, now = new Date()) {
    if (typeof targetUserId !== 'string' || !targetUserId) return { count: 0 };
    return this.prisma.roomParticipant.updateMany({
      where: { roomId, userId: targetUserId, hasMic: true, micExpiresAt: { not: null, lte: now } },
      data: { hasMic: false, micGrantedAt: null, micExpiresAt: null },
    });
  }

  async extendMicExpiry(roomId: string, targetUserId: string, newExpiresAt: Date | null) {
    if (typeof targetUserId !== 'string' || !targetUserId) return { count: 0 };
    return this.prisma.roomParticipant.updateMany({
      where: { roomId, userId: targetUserId, hasMic: true },
      data: { micExpiresAt: newExpiresAt },
    });
  }

  async clearAllMics(roomId: string) {
    return this.prisma.roomParticipant.updateMany({
      where: { roomId },
      data: { hasMic: false, micGrantedAt: null, micExpiresAt: null },
    });
  }

  async getRoomMicConfig(roomId: string) {
    return this.prisma.room.findUnique({
      where: { id: roomId },
      select: {
        maxConcurrentMics: true,
        micTimeLimitSeconds: true,
        micQueueAutoAdvance: true,
        allowPushToTalk: true,
        whoCanSpeak: true,
      },
    });
  }

  async getMicQueueAndSpeakers(roomId: string) {
    const participants = await this.prisma.roomParticipant.findMany({
      where: { roomId, OR: [{ hasMic: true }, { handRaised: true }] },
      include: { user: { select: { id: true, displayName: true, username: true } } },
    });
    const speakers = participants
      .filter((p) => p.hasMic)
      .map((p) => ({
        userId: p.userId,
        displayName: p.user.displayName || p.user.username,
        micGrantedAt: p.micGrantedAt?.toISOString() || null,
        micExpiresAt: p.micExpiresAt?.toISOString() || null,
      }));
    const queue = participants
      .filter((p) => !p.hasMic && p.handRaised)
      .sort((a, b) => (a.handRaisedAt?.getTime() || 0) - (b.handRaisedAt?.getTime() || 0))
      .map((p, idx) => ({
        position: idx + 1,
        userId: p.userId,
        displayName: p.user.displayName || p.user.username,
        handRaisedAt: p.handRaisedAt?.toISOString() || null,
      }));
    return { speakers, queue };
  }

  async popNextHandRaised(roomId: string) {
    const list = await this.prisma.roomParticipant.findMany({
      where: { roomId, handRaised: true, hasMic: false, isMuted: false },
      orderBy: { handRaisedAt: 'asc' },
      take: 1,
      include: { user: { select: { id: true, displayName: true } } },
    });
    return list[0] || null;
  }

  async updateRoomAmbient(roomId: string, data: { ambientAudioUrl?: string | null; ambientAudioTitle?: string | null; isAmbientPlaying?: boolean }) {
    return this.prisma.room.update({
      where: { id: roomId },
      data: {
        ...(data.ambientAudioUrl !== undefined && { ambientAudioUrl: data.ambientAudioUrl || null }),
        ...(data.ambientAudioTitle !== undefined && { ambientAudioTitle: data.ambientAudioTitle || null }),
        ...(typeof data.isAmbientPlaying === 'boolean' && { isAmbientPlaying: data.isAmbientPlaying }),
      },
      select: { id: true, ambientAudioUrl: true, ambientAudioTitle: true, isAmbientPlaying: true },
    });
  }

  async getRoomModUserIds(roomId: string): Promise<string[]> {
    const [room, accounts] = await Promise.all([
      this.prisma.room.findUnique({ where: { id: roomId }, select: { ownerUserId: true } }),
      this.prisma.roomAccount.findMany({
        where: { roomId, rank: { in: ['OWNER', 'MASTER_ROOT', 'ROOT', 'SUPER_ADMIN', 'ADMIN'] } },
        select: { userId: true },
      }),
    ]);
    const ids = new Set<string>(accounts.map((a) => a.userId));
    if (room?.ownerUserId) ids.add(room.ownerUserId);
    return Array.from(ids);
  }

  async setMuted(roomId: string, actorId: string, targetUserId: string, isMuted: boolean, actorIp?: string, actorName?: string) {
    await this.prisma.roomParticipant.updateMany({ where: { roomId, userId: targetUserId }, data: { isMuted } });
    const target = await this.prisma.user.findUnique({ where: { id: targetUserId }, select: { username: true } });
    await this.prisma.roomAuditLog.create({
      data: {
        roomId,
        actorId,
        targetId: targetUserId,
        action: isMuted ? 'MUTE' : 'UNMUTE',
        ipAddress: actorIp,
        details: JSON.stringify({ actorName, targetName: target?.username, ip: actorIp }),
      },
    });
  }

  async kickUser(roomId: string, actorId: string, targetUserId: string, actorIp?: string, actorName?: string) {
    await this.prisma.roomParticipant.deleteMany({ where: { roomId, userId: targetUserId } });
    const target = await this.prisma.user.findUnique({ where: { id: targetUserId }, select: { username: true } });
    await this.prisma.roomAuditLog.create({
      data: {
        roomId,
        actorId,
        targetId: targetUserId,
        action: 'KICK',
        ipAddress: actorIp,
        details: JSON.stringify({ actorName, targetName: target?.username, ip: actorIp }),
      },
    });
  }

  async banUser(
    roomId: string,
    actorId: string,
    targetUserId: string,
    reason?: string,
    actorIp?: string,
    actorName?: string,
    targetIp?: string,
    targetDeviceId?: string,
    durationMinutes?: number,
  ) {
    await this.prisma.roomParticipant.deleteMany({ where: { roomId, userId: targetUserId } });
    const target = await this.prisma.user.findUnique({ where: { id: targetUserId }, select: { username: true } });
    await this.prisma.roomBan.create({
      data: {
        roomId,
        userId: targetUserId,
        issuerId: actorId,
        ipAddress: targetIp || undefined,
        deviceId: targetDeviceId || undefined,
        reason,
        expiresAt: durationMinutes && durationMinutes > 0 ? new Date(Date.now() + durationMinutes * 60_000) : null,
      },
    });
    await this.prisma.roomAuditLog.create({
      data: {
        roomId,
        actorId,
        targetId: targetUserId,
        action: 'BAN_USER',
        ipAddress: actorIp,
        details: JSON.stringify({ actorName, targetName: target?.username, targetIp, targetDeviceId, reason, durationMinutes: durationMinutes || null, ip: actorIp }),
      },
    });
  }

  async setRoomLock(roomId: string, isLocked: boolean) {
    return this.prisma.room.update({ where: { id: roomId }, data: { isLocked } });
  }

  async setRank(
    roomId: string,
    targetUserId: string,
    rank: string,
    password?: string,
    permissions?: string[] | null,
    actorId?: string,
    actorIp?: string,
    actorName?: string,
  ): Promise<string[]> {
    const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) return [];
    let permissionsJson: string | null = null;
    if (rank === 'GUEST') {
      await this.prisma.roomAccount.deleteMany({ where: { roomId, userId: targetUserId } });
    } else {
      const existing = await this.prisma.roomAccount.findUnique({
        where: { roomId_userId: { roomId, userId: targetUserId } },
      });
      const isGuest = user.username.startsWith('guest_');
      const suppliedPassword = password?.trim();
      if (isGuest && suppliedPassword && suppliedPassword.length < 4) {
        throw new Error('كلمة مرور الزائر يجب أن تكون 4 أحرف على الأقل');
      }
      if (isGuest && !existing?.passwordHash && !suppliedPassword) {
        throw new Error('كلمة مرور الزائر مطلوبة (4 أحرف على الأقل) لمنحه رتبة');
      }
      const passwordHash = isGuest
        ? suppliedPassword
          ? await bcrypt.hash(suppliedPassword, 10)
          : existing?.passwordHash ?? null
        : null;
      if (permissions === undefined) {
        permissionsJson = existing?.permissions ?? null;
      } else if (permissions === null) {
        permissionsJson = null;
      } else {
        permissionsJson = JSON.stringify(permissions.filter((p) => (ALL_PERMISSIONS as readonly string[]).includes(p)));
      }
      await this.prisma.roomAccount.upsert({
        where: { roomId_userId: { roomId, userId: targetUserId } },
        update: { rank, permissions: permissionsJson, passwordHash },
        create: {
          roomId,
          userId: targetUserId,
          rank,
          username: user.username,
          passwordHash,
          permissions: permissionsJson,
          isMasterRoot: rank === 'MASTER_ROOT',
        },
      });
    }
    await this.prisma.roomParticipant.updateMany({
      where: { roomId, userId: targetUserId },
      data: { rank, permissions: permissionsJson },
    });
    if (actorId) {
      await this.prisma.roomAuditLog.create({
        data: {
          roomId,
          actorId,
          targetId: targetUserId,
          action: 'GRANT_RANK',
          ipAddress: actorIp,
          details: JSON.stringify({ actorName, targetName: user.username, rank, permissions: resolvePermissions(rank, permissionsJson), ip: actorIp }),
        },
      });
    }
    return resolvePermissions(rank, permissionsJson);
  }

  async setNameColor(roomId: string, targetUserId: string, nameColor: string | null) {
    return this.prisma.roomParticipant.updateMany({ where: { roomId, userId: targetUserId }, data: { nameColor } });
  }

  async createVote(roomId: string, question: string, options: string[]) {
    if (typeof question !== 'string' || !question.trim() || question.length > 200) throw new Error('اكتب سؤالاً لا يتجاوز 200 حرف');
    if (!Array.isArray(options) || options.length < 2 || options.length > 10 || options.some((option) => typeof option !== 'string' || !option.trim() || option.length > 100)) {
      throw new Error('يجب إضافة من خيارين إلى 10 خيارات، بحد أقصى 100 حرف لكل خيار');
    }
    const vote = await this.prisma.roomVote.create({
      data: { roomId, question, options: JSON.stringify(options) },
      include: { ballots: true },
    });
    return { ...vote, options: JSON.parse(vote.options) };
  }

  async castVote(roomId: string, voteId: string, userId: string, choice: number) {
    if (typeof voteId !== 'string' || !voteId) throw new Error('التصويت غير صالح');
    const activeVote = await this.prisma.roomVote.findFirst({ where: { id: voteId, roomId, status: 'ACTIVE' } });
    if (!activeVote) throw new Error('التصويت غير موجود أو انتهى');
    const options = JSON.parse(activeVote.options);
    if (!Number.isInteger(choice) || choice < 0 || choice >= options.length) throw new Error('الاختيار غير صالح');
    await this.prisma.roomBallot.upsert({
      where: { voteId_userId: { voteId, userId } },
      update: { choice },
      create: { voteId, userId, choice },
    });
    const vote = await this.prisma.roomVote.findFirst({ where: { id: voteId, roomId }, include: { ballots: true } });
    return vote ? { ...vote, options: JSON.parse(vote.options) } : null;
  }

  async cancelVote(roomId: string, voteId: string) {
    if (typeof voteId !== 'string' || !voteId) throw new Error('التصويت غير صالح');
    const updated = await this.prisma.roomVote.updateMany({ where: { id: voteId, roomId, status: 'ACTIVE' }, data: { status: 'CANCELLED' } });
    if (updated.count !== 1) throw new Error('التصويت غير موجود أو انتهى');
  }
}
