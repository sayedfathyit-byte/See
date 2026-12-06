import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ALL_PERMISSIONS, resolvePermissions } from '../chat/chat.service';
import * as bcrypt from 'bcryptjs';

const RANK_POWER: Record<string, number> = {
  OWNER: 100,
  MASTER_ROOT: 90,
  ROOT: 80,
  SUPER_ADMIN: 60,
  ADMIN: 40,
  MEMBER: 20,
  GUEST: 0,
};
const MANAGEABLE_RANKS = ['MEMBER', 'ADMIN', 'SUPER_ADMIN', 'MASTER_ROOT'];

function getRankPower(rank: string): number {
  return RANK_POWER[rank] ?? 0;
}

@Injectable()
export class RoomsService {
  constructor(private prisma: PrismaService) {}

  async findAll(zoneId?: string, search?: string) {
    const rooms = await this.prisma.room.findMany({
      where: {
        isActive: true,
        ...(zoneId ? { zoneId } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search } },
                { topic: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      include: {
        zone: true,
        plan: true,
        _count: { select: { participants: true } },
      },
    });

    return rooms.map((r) => ({
      id: r.id,
      title: r.title,
      topic: r.topic,
      zoneId: r.zoneId,
      zone: r.zone,
      planId: r.planId,
      capacity: r.capacity,
      isLocked: r.isLocked,
      isFeatured: r.isFeatured,
      onlineCount: r._count.participants,
    }));
  }

  async findOne(id: string) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        zone: true,
        plan: true,
        _count: { select: { participants: true } },
      },
    });
    if (!room) throw new NotFoundException('الغرفة غير موجودة');

    const { roomPassword, ...safeRoom } = room;
    return {
      ...safeRoom,
      hasPassword: Boolean(roomPassword),
      onlineCount: room._count.participants,
    };
  }

  async getParticipants(roomId: string, limit = 200) {
    const [participants, accounts, restrictions] = await Promise.all([
      this.prisma.roomParticipant.findMany({
        where: { roomId },
        take: Math.min(Math.max(1, Number(limit) || 200), 500),
        include: {
          user: {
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
              bio: true,
              mood: true,
            },
          },
        },
        orderBy: { joinedAt: 'asc' },
      }),
      this.prisma.roomAccount.findMany({
        where: { roomId },
        select: { userId: true, isMasterGirl: true, permissions: true },
      }),
      this.prisma.roomRestriction.findMany({ where: { roomId }, select: { userId: true, type: true } }),
    ]);
    const accMap = new Map(accounts.map((a) => [a.userId, a]));
    const restrictionMap = new Map<string, string[]>();
    for (const restriction of restrictions) {
      restrictionMap.set(restriction.userId, [...(restrictionMap.get(restriction.userId) || []), restriction.type]);
    }
    return participants.map((p) => {
      const acc = accMap.get(p.userId);
      return {
        ...p,
        permissions: resolvePermissions(p.rank, p.permissions ?? acc?.permissions),
        restrictions: restrictionMap.get(p.userId) || [],
        isMasterGirl: Boolean(acc?.isMasterGirl),
      };
    });
  }

  private async getActorRank(roomId: string, actorId: string): Promise<string> {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('الغرفة غير موجودة');
    if (room.ownerUserId === actorId) return 'OWNER';
    const user = await this.prisma.user.findUnique({ where: { id: actorId } });
    if (user?.globalRole === 'SUPER_ADMIN') return 'OWNER';
    const account = await this.prisma.roomAccount.findUnique({
      where: { roomId_userId: { roomId, userId: actorId } },
    });
    return account?.rank || 'GUEST';
  }

  async checkRoomManagementAccess(roomId: string, userId: string) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('الغرفة غير موجودة');
    if (room.ownerUserId === userId) return true;
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user?.globalRole === 'SUPER_ADMIN') return true;
    const account = await this.prisma.roomAccount.findUnique({
      where: { roomId_userId: { roomId, userId } },
    });
    if (account && resolvePermissions(account.rank, account.permissions).includes('MANAGE_ROOM')) return true;
    throw new ForbiddenException('ليس لديك صلاحية الوصول إلى لوحة إدارة هذه الغرفة');
  }

  async getManagementOverview(roomId: string, userId: string) {
    await this.checkRoomManagementAccess(roomId, userId);
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: {
        zone: true,
        plan: true,
        owner: { select: { id: true, username: true, displayName: true } },
        _count: { select: { participants: true, accounts: true, bans: true, messages: true } },
      },
    });
    if (!room) throw new NotFoundException('الغرفة غير موجودة');
    return {
      room: {
        id: room.id,
        title: room.title,
        topic: room.topic,
        capacity: room.capacity,
        isLocked: room.isLocked,
        hasPassword: Boolean(room.roomPassword),
        welcomeMessage: room.welcomeMessage,
        zone: room.zone,
        plan: room.plan,
        owner: room.owner,
        createdAt: room.createdAt,
      },
      stats: {
        onlineCount: room._count.participants,
        accountsCount: room._count.accounts,
        bansCount: room._count.bans,
        messagesCount: room._count.messages,
      },
    };
  }

  async getManagementSettings(roomId: string, userId: string) {
    await this.checkRoomManagementAccess(roomId, userId);
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('الغرفة غير موجودة');
    return {
      title: room.title,
      topic: room.topic,
      welcomeMessage: room.welcomeMessage || '',
      isLocked: room.isLocked,
      lockReason: room.lockReason || '',
      hasPassword: Boolean(room.roomPassword),
      bannedWords: room.bannedWords || '',
      disableLinks: room.disableLinks,
      disableAvatars: room.disableAvatars,
      allowPictures: room.allowPictures,
      smileysEnabled: room.smileysEnabled,
      whoCanSpeak: room.whoCanSpeak,
      whoCanSendPm: room.whoCanSendPm,
      titleColor: room.titleColor || '#8080c0',
      backColor: room.backColor || '#9f9fd0',
      frameColor: room.frameColor || '#cbcbe4',
      borderColor: room.borderColor || '#3c3c77',
      textColor: room.textColor || '#181830',
      isBackgroundFlat: room.isBackgroundFlat,
      roomStyle: room.roomStyle,
      maxConcurrentMics: room.maxConcurrentMics,
      micTimeLimitSeconds: room.micTimeLimitSeconds,
      micQueueAutoAdvance: room.micQueueAutoAdvance,
      allowPushToTalk: room.allowPushToTalk,
      ambientAudioUrl: room.ambientAudioUrl || '',
      ambientAudioTitle: room.ambientAudioTitle || '',
      isAmbientPlaying: room.isAmbientPlaying,
    };
  }

  async updateManagementSettings(roomId: string, userId: string, data: any) {
    await this.checkRoomManagementAccess(roomId, userId);
    const fields = [
      'title',
      'topic',
      'welcomeMessage',
      'isLocked',
      'lockReason',
      'bannedWords',
      'disableLinks',
      'disableAvatars',
      'allowPictures',
      'smileysEnabled',
      'whoCanSpeak',
      'whoCanSendPm',
      'titleColor',
      'backColor',
      'frameColor',
      'borderColor',
      'textColor',
      'isBackgroundFlat',
      'roomStyle',
      'maxConcurrentMics',
      'micTimeLimitSeconds',
      'micQueueAutoAdvance',
      'allowPushToTalk',
      'ambientAudioUrl',
      'ambientAudioTitle',
      'isAmbientPlaying',
    ];
    const updateData: any = {};
    for (const f of fields) {
      if (data[f] !== undefined) updateData[f] = data[f];
    }
    if (data.roomPassword !== undefined) {
      updateData.roomPassword = data.roomPassword ? await bcrypt.hash(String(data.roomPassword), 10) : null;
    }

    const updated = await this.prisma.room.update({ where: { id: roomId }, data: updateData });
    await this.prisma.roomAuditLog.create({
      data: { roomId, actorId: userId, action: 'UPDATE_SETTINGS', details: JSON.stringify({ changes: Object.keys(updateData) }) },
    });
    return { ok: true, message: 'تم حفظ إعدادات وفلاتر الغرفة بنجاح', room: updated };
  }

  async getManagementAccounts(roomId: string, userId: string) {
    await this.checkRoomManagementAccess(roomId, userId);
    const actorRank = await this.getActorRank(roomId, userId);
    const actorPower = getRankPower(actorRank);
    const accounts = await this.prisma.roomAccount.findMany({
      where: { roomId },
      include: { user: { select: { id: true, username: true, displayName: true, avatarIndex: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return accounts.map((acc) => ({
      id: acc.id,
      userId: acc.userId,
      username: acc.username,
      displayName: acc.user.displayName,
      rank: acc.rank,
      permissions: resolvePermissions(acc.rank, acc.permissions),
      isCustomPermissions: typeof acc.permissions === 'string',
      isMachineLocked: acc.isMachineLocked,
      lockedIp: acc.lockedIp,
      lockedDeviceId: acc.lockedDeviceId,
      isMasterGirl: acc.isMasterGirl,
      usesProfilePassword: !acc.username.startsWith('guest_'),
      createdAt: acc.createdAt,
      canEdit: actorPower > getRankPower(acc.rank) && acc.rank !== 'OWNER',
    }));
  }

  async lookupManagementAccount(roomId: string, actorId: string, username: string) {
    await this.checkRoomManagementAccess(roomId, actorId);
    const cleanUsername = username?.trim();
    if (!cleanUsername) throw new ForbiddenException('اسم المستخدم مطلوب');
    const user = await this.prisma.user.findUnique({
      where: { username: cleanUsername },
      select: { username: true },
    });
    return {
      username: cleanUsername,
      kind: !user ? 'new' : user.username.startsWith('guest_') ? 'guest' : 'profile',
    };
  }

  async createManagementAccount(roomId: string, actorId: string, data: any) {
    await this.checkRoomManagementAccess(roomId, actorId);
    const actorRank = await this.getActorRank(roomId, actorId);
    const actorPower = getRankPower(actorRank);
    const cleanUsername = data.username?.trim();
    if (!cleanUsername) throw new ForbiddenException('اسم المستخدم مطلوب');
    const targetRank = data.rank || 'MEMBER';
    if (!MANAGEABLE_RANKS.includes(targetRank)) {
      throw new ForbiddenException('لا يمكن إضافة هذه الرتبة من لوحة إدارة الغرفة');
    }
    if (getRankPower(targetRank) >= actorPower) {
      throw new ForbiddenException('لا يمكنك إضافة رتبة مساوية أو أعلى من رتبتك');
    }

    let user = await this.prisma.user.findUnique({ where: { username: cleanUsername } });
    const suppliedPassword = typeof data.password === 'string' ? data.password.trim() : '';
    let passwordHash: string | null = null;
    if (!user) {
      throw new ForbiddenException('الملف غير موجود؛ إنشاء الملفات متاح من لوحة الإدارة فقط');
    }
    if (user.username.startsWith('guest_')) {
      const existing = await this.prisma.roomAccount.findUnique({ where: { roomId_userId: { roomId, userId: user.id } } });
      if (suppliedPassword && suppliedPassword.length < 4) {
        throw new ForbiddenException('كلمة مرور الزائر يجب أن تكون 4 أحرف على الأقل');
      }
      passwordHash = suppliedPassword
        ? await bcrypt.hash(suppliedPassword, 10)
        : existing?.passwordHash ?? null;
      if (!passwordHash) throw new ForbiddenException('كلمة مرور الزائر مطلوبة (4 أحرف على الأقل)');
    }

    const permissionsJson = Array.isArray(data.permissions)
      ? JSON.stringify(data.permissions.filter((p: string) => (ALL_PERMISSIONS as readonly string[]).includes(p)))
      : null;

    const account = await this.prisma.roomAccount.upsert({
      where: { roomId_userId: { roomId, userId: user.id } },
      update: {
        rank: targetRank,
        username: cleanUsername,
        passwordHash,
        permissions: permissionsJson,
        isMachineLocked: Boolean(data.isMachineLocked),
        hasRootPanel: getRankPower(targetRank) >= 80,
        isMasterRoot: targetRank === 'MASTER_ROOT',
        isMasterGirl: Boolean(data.isMasterGirl),
      },
      create: {
        roomId,
        userId: user.id,
        rank: targetRank,
        username: cleanUsername,
        passwordHash,
        permissions: permissionsJson,
        isMachineLocked: Boolean(data.isMachineLocked),
        hasRootPanel: getRankPower(targetRank) >= 80,
        isMasterRoot: targetRank === 'MASTER_ROOT',
        isMasterGirl: Boolean(data.isMasterGirl),
      },
    });

    await this.prisma.roomAuditLog.create({
      data: { roomId, actorId, targetId: user.id, action: 'CREATE_ACCOUNT', details: JSON.stringify({ rank: account.rank, username: cleanUsername }) },
    });
    return { ok: true, message: `تمت إضافة حساب: ${cleanUsername}`, account };
  }

  async updateManagementAccountRank(roomId: string, actorId: string, accountId: string, newRank: string) {
    await this.checkRoomManagementAccess(roomId, actorId);
    const actorPower = getRankPower(await this.getActorRank(roomId, actorId));
    if (!MANAGEABLE_RANKS.includes(newRank)) {
      throw new ForbiddenException('لا يمكن تعيين هذه الرتبة من لوحة إدارة الغرفة');
    }
    const account = await this.prisma.roomAccount.findUnique({ where: { id: accountId } });
    if (!account || account.roomId !== roomId) throw new NotFoundException('الحساب غير موجود');
    const room = await this.prisma.room.findUnique({ where: { id: roomId }, select: { ownerUserId: true } });
    if (room?.ownerUserId === account.userId || account.rank === 'OWNER') {
      throw new ForbiddenException('لا يمكن تغيير رتبة مالك الغرفة');
    }
    if (getRankPower(account.rank) >= actorPower || getRankPower(newRank) >= actorPower) {
      throw new ForbiddenException('لا يمكنك تعديل رتبة مساوية أو أعلى من رتبتك');
    }

    const updated = await this.prisma.roomAccount.update({
      where: { id: accountId },
      data: {
        rank: newRank,
        hasRootPanel: getRankPower(newRank) >= 80,
        isMasterRoot: newRank === 'MASTER_ROOT',
        ...(!account.username.startsWith('guest_') ? { passwordHash: null } : {}),
      },
    });
    await this.prisma.roomParticipant.updateMany({ where: { roomId, userId: account.userId }, data: { rank: newRank } });
    await this.prisma.roomAuditLog.create({
      data: { roomId, actorId, targetId: account.userId, action: 'CHANGE_RANK', details: JSON.stringify({ from: account.rank, to: newRank }) },
    });
    return { ok: true, message: 'تم تغيير الرتبة بنجاح', account: updated };
  }

  async updateManagementAccountPassword(roomId: string, actorId: string, accountId: string, newPassword: string) {
    await this.checkRoomManagementAccess(roomId, actorId);
    if (!newPassword || newPassword.length < 4) throw new ForbiddenException('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
    const actorPower = getRankPower(await this.getActorRank(roomId, actorId));
    const account = await this.prisma.roomAccount.findUnique({ where: { id: accountId } });
    if (!account || account.roomId !== roomId) throw new NotFoundException('الحساب غير موجود');
    if (getRankPower(account.rank) >= actorPower) throw new ForbiddenException('غير مصرح');
    if (!account.username.startsWith('guest_')) {
      throw new ForbiddenException('هذا الملف يستخدم كلمة مروره الشخصية؛ غيّرها من إعدادات الملف');
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.roomAccount.update({ where: { id: accountId }, data: { passwordHash } });
    return { ok: true, message: 'تم تغيير كلمة المرور بنجاح' };
  }

  async updateManagementAccountPermissions(roomId: string, actorId: string, accountId: string, permissions: string[] | null) {
    await this.checkRoomManagementAccess(roomId, actorId);
    const actorPower = getRankPower(await this.getActorRank(roomId, actorId));
    const account = await this.prisma.roomAccount.findUnique({ where: { id: accountId } });
    if (!account || account.roomId !== roomId) throw new NotFoundException('الحساب غير موجود');
    if (account.rank === 'OWNER') throw new ForbiddenException('لا يمكن تعديل صلاحيات مالك الغرفة');
    if (getRankPower(account.rank) >= actorPower) throw new ForbiddenException('غير مصرح');
    const permissionsJson = Array.isArray(permissions)
      ? JSON.stringify(permissions.filter((p) => (ALL_PERMISSIONS as readonly string[]).includes(p)))
      : null;
    await this.prisma.roomAccount.update({ where: { id: accountId }, data: { permissions: permissionsJson } });
    await this.prisma.roomParticipant.updateMany({ where: { roomId, userId: account.userId }, data: { permissions: permissionsJson } });
    return { ok: true, message: 'تم تحديث الصلاحيات بنجاح', permissions: resolvePermissions(account.rank, permissionsJson) };
  }

  async updateManagementAccountMachineLock(roomId: string, actorId: string, accountId: string, isMachineLocked: boolean) {
    await this.checkRoomManagementAccess(roomId, actorId);
    const actorPower = getRankPower(await this.getActorRank(roomId, actorId));
    const account = await this.prisma.roomAccount.findUnique({ where: { id: accountId } });
    if (!account || account.roomId !== roomId) throw new NotFoundException('الحساب غير موجود');
    if (getRankPower(account.rank) >= actorPower) throw new ForbiddenException('غير مصرح');
    await this.prisma.roomAccount.update({
      where: { id: accountId },
      data: {
        isMachineLocked: Boolean(isMachineLocked),
        ...(isMachineLocked ? {} : { lockedIp: null, lockedDeviceId: null }),
      },
    });
    return { ok: true, message: isMachineLocked ? 'تم تفعيل قفل الجهاز' : 'تم إلغاء قفل الجهاز ومسح الربط السابق' };
  }

  async deleteManagementAccount(roomId: string, actorId: string, accountId: string) {
    await this.checkRoomManagementAccess(roomId, actorId);
    const actorPower = getRankPower(await this.getActorRank(roomId, actorId));
    const account = await this.prisma.roomAccount.findUnique({ where: { id: accountId } });
    if (!account || account.roomId !== roomId) throw new NotFoundException('الحساب غير موجود');
    const room = await this.prisma.room.findUnique({ where: { id: roomId }, select: { ownerUserId: true } });
    if (room?.ownerUserId === account.userId || account.rank === 'OWNER') {
      throw new ForbiddenException('لا يمكن حذف مالك الغرفة');
    }
    if (getRankPower(account.rank) >= actorPower) throw new ForbiddenException('غير مصرح');
    await this.prisma.roomAccount.delete({ where: { id: accountId } });
    await this.prisma.roomParticipant.updateMany({ where: { roomId, userId: account.userId }, data: { rank: 'GUEST' } });
    await this.prisma.roomAuditLog.create({
      data: { roomId, actorId, targetId: account.userId, action: 'DELETE_ACCOUNT', details: JSON.stringify({ username: account.username, rank: account.rank }) },
    });
    return { ok: true, message: 'تم حذف الحساب بنجاح' };
  }

  async getManagementBans(roomId: string, userId: string) {
    await this.checkRoomManagementAccess(roomId, userId);
    return this.prisma.roomBan.findMany({
      where: { roomId },
      include: {
        user: { select: { id: true, username: true, displayName: true } },
        issuer: { select: { id: true, username: true, displayName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createManagementBan(roomId: string, actorId: string, data: any) {
    await this.checkRoomManagementAccess(roomId, actorId);
    let targetUserId = data.userId;
    if (!targetUserId && data.username) {
      const targetUser = await this.prisma.user.findUnique({ where: { username: data.username } });
      if (targetUser) targetUserId = targetUser.id;
    }
    if (!targetUserId) throw new NotFoundException('المستخدم المراد حظره غير موجود');
    const room = await this.prisma.room.findUnique({ where: { id: roomId }, select: { ownerUserId: true } });
    if (room?.ownerUserId === targetUserId) throw new ForbiddenException('لا يمكن حظر مالك الغرفة');

    const durationMinutes = data.durationMinutes ? parseInt(data.durationMinutes, 10) : 60 * 24;
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
    const ban = await this.prisma.roomBan.create({
      data: {
        roomId,
        userId: targetUserId,
        issuerId: actorId,
        ipAddress: data.ipAddress?.trim() || undefined,
        deviceId: data.deviceId?.trim() || undefined,
        reason: data.reason || 'مخالفة قوانين الغرفة',
        expiresAt,
      },
    });
    await this.prisma.roomAuditLog.create({
      data: { roomId, actorId, targetId: targetUserId, action: 'BAN_USER', details: JSON.stringify({ reason: data.reason, durationMinutes }) },
    });
    return { ok: true, message: 'تم حظر المستخدم بنجاح', ban };
  }

  async deleteManagementBan(roomId: string, actorId: string, banId: string) {
    await this.checkRoomManagementAccess(roomId, actorId);
    const ban = await this.prisma.roomBan.findUnique({ where: { id: banId } });
    if (!ban || ban.roomId !== roomId) throw new NotFoundException('الحظر غير موجود');
    await this.prisma.roomBan.delete({ where: { id: banId } });
    await this.prisma.roomAuditLog.create({
      data: { roomId, actorId, targetId: ban.userId, action: 'UNBAN_USER', details: JSON.stringify({ banId }) },
    });
    return { ok: true, message: 'تم فك الحظر بنجاح' };
  }

  async getManagementAuditLogs(roomId: string, userId: string) {
    await this.checkRoomManagementAccess(roomId, userId);
    return this.prisma.roomAuditLog.findMany({ where: { roomId }, orderBy: { createdAt: 'desc' }, take: 50 });
  }
}
