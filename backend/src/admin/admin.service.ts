import { Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  async getDashboard() {
    const profileFilter = {
      OR: [
        { nameBadge: { in: ['ROYAL', 'GOLD', 'SILVER'] } },
        { globalRole: { in: ['SUPER_ADMIN', 'RESELLER'] } },
      ],
    };
    const [
      totalUsers,
      totalRooms,
      activeRooms,
      totalRoots,
      resellersCount,
      totalGifts,
      activeGifts,
      pendingReports,
      coinsAgg,
      recentReports,
    ] = await Promise.all([
      this.prisma.user.count({ where: profileFilter }),
      this.prisma.room.count(),
      this.prisma.room.count({ where: { isActive: true } }),
      this.prisma.roomAccount.count({ where: { rank: { in: ['OWNER', 'MASTER_ROOT', 'ROOT'] } } }),
      this.prisma.user.count({ where: { globalRole: 'RESELLER' } }),
      this.prisma.gift.count(),
      this.prisma.gift.count({ where: { isActive: true } }),
      this.prisma.roomReport.count({ where: { status: 'PENDING' } }),
      this.prisma.user.aggregate({ _sum: { coinsBalance: true } }),
      this.prisma.roomReport.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          reportedName: true,
          reason: true,
          status: true,
          createdAt: true,
          room: { select: { id: true, title: true } },
          reporter: { select: { id: true, displayName: true } },
        },
      }),
    ]);
    return {
      stats: {
        totalUsers,
        totalRooms,
        activeRooms,
        totalRoots,
        resellersCount,
        totalGifts,
        activeGifts,
        pendingReports,
        totalCoins: coinsAgg._sum.coinsBalance ?? 0,
      },
      recentReports,
    };
  }

  async getUsers(search?: string, limit = 50, offset = 0) {
    const profileFilter = {
      OR: [
        { nameBadge: { in: ['ROYAL', 'GOLD', 'SILVER'] } },
        { globalRole: { in: ['SUPER_ADMIN', 'RESELLER'] } },
      ],
    };
    return this.prisma.user.findMany({
      where: search
        ? {
            AND: [
              profileFilter,
              {
                OR: [
                  { username: { contains: search } },
                  { displayName: { contains: search } },
                ],
              },
            ],
          }
        : profileFilter,
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(1, Number(limit) || 50), 200),
      skip: Math.max(0, Number(offset) || 0),
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        globalRole: true,
        nameBadge: true,
        coinsBalance: true,
        photoUrl: true,
        bannerUrl: true,
        bio: true,
        isBanned: true,
        countryCode: true,
        createdAt: true,
      },
    });
  }

  async createUserWithProfile(data: {
    username: string;
    password: string;
    displayName?: string;
    nameBadge?: string;
    countryCode?: string;
    bio?: string;
    photoUrl?: string;
    bannerUrl?: string;
  }) {
    const cleanUsername = data.username?.trim();
    if (!cleanUsername) throw new BadRequestException('اسم المستخدم مطلوب');
    if (cleanUsername.toLowerCase().startsWith('guest_')) {
      throw new BadRequestException('الأسماء التي تبدأ بـ guest_ مخصصة للزوار');
    }
    if (!data.password || data.password.length < 4) {
      throw new BadRequestException('كلمة المرور مطلوبة (4 أحرف على الأقل)');
    }
    const existing = await this.prisma.user.findUnique({ where: { username: cleanUsername } });
    if (existing) throw new ConflictException('اسم المستخدم مستخدم بالفعل');

    const passwordHash = await bcrypt.hash(data.password, 10);
    const allowedBadges = ['NONE', 'ROYAL', 'GOLD', 'SILVER'];
    const nameBadge = allowedBadges.includes(data.nameBadge || '') ? data.nameBadge! : 'ROYAL';

    return this.prisma.user.create({
      data: {
        username: cleanUsername,
        displayName: cleanUsername,
        passwordHash,
        globalRole: 'USER',
        nameBadge,
        countryCode: data.countryCode || undefined,
        bio: data.bio?.trim() || undefined,
        photoUrl: data.photoUrl?.trim() || undefined,
        bannerUrl: data.bannerUrl?.trim() || undefined,
        avatarIndex: Math.floor(Math.random() * 10),
      },
      select: { id: true, username: true, displayName: true, globalRole: true, nameBadge: true, createdAt: true },
    });
  }

  async setUserBadge(id: string, nameBadge: string) {
    if (!['NONE', 'ROYAL', 'GOLD', 'SILVER'].includes(nameBadge)) {
      throw new BadRequestException('نوع الشارة غير صالح');
    }
    return this.prisma.user.update({
      where: { id },
      data: { nameBadge },
      select: { id: true, username: true, nameBadge: true },
    });
  }

  async updateUserDisplayName(id: string, displayName: string) {
    const clean = displayName?.trim();
    if (!clean) throw new BadRequestException('الاسم مطلوب');
    if (clean.toLowerCase().startsWith('guest_')) {
      throw new BadRequestException('الأسماء التي تبدأ بـ guest_ مخصصة للزوار');
    }
    const existing = await this.prisma.user.findFirst({ where: { username: clean, id: { not: id } } });
    if (existing) throw new ConflictException('هذا الاسم مستخدم بالفعل');
    const updated = await this.prisma.user.update({
      where: { id },
      data: { username: clean, displayName: clean },
      select: { id: true, username: true, displayName: true },
    });
    await this.prisma.roomAccount.updateMany({ where: { userId: id }, data: { username: clean } });
    return updated;
  }

  async deleteUser(id: string, actorId?: string) {
    if (actorId && id === actorId) {
      throw new ForbiddenException('لا يمكنك حذف حسابك الشخصي');
    }
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, globalRole: true },
    });
    if (!target) throw new NotFoundException('المستخدم غير موجود');
    if (target.globalRole === 'SUPER_ADMIN') {
      const superAdmins = await this.prisma.user.count({ where: { globalRole: 'SUPER_ADMIN' } });
      if (superAdmins <= 1) {
        throw new ForbiddenException('لا يمكن حذف آخر مدير نظام (SUPER_ADMIN)');
      }
    }
    await this.prisma.user.delete({ where: { id } });
    return { ok: true };
  }

  async setUserBan(id: string, isBanned: boolean) {
    return this.prisma.user.update({
      where: { id },
      data: { isBanned },
      select: { id: true, username: true, isBanned: true },
    });
  }

  async resetUserPassword(id: string, password: string) {
    if (!password || password.length < 4) {
      throw new BadRequestException('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
    return { ok: true };
  }

  async getRooms() {
    return this.prisma.room.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        zone: true,
        plan: true,
        owner: { select: { id: true, username: true, displayName: true } },
        _count: { select: { participants: true, accounts: true } },
      },
    });
  }

  async createRoom(data: {
    title: string;
    topic?: string;
    zoneId?: string;
    planId?: string;
    ownerUsername?: string;
    ownerPassword?: string;
    capacity?: number;
    isFeatured?: boolean;
  }) {
    let ownerUserId: string | undefined;
    let ownerRoomPasswordHash: string | null = null;
    const cleanOwner = data.ownerUsername?.trim();
    if (cleanOwner) {
      let owner = await this.prisma.user.findUnique({ where: { username: cleanOwner } });
      if (!owner) {
        if (cleanOwner.toLowerCase().startsWith('guest_')) {
          throw new BadRequestException('الأسماء التي تبدأ بـ guest_ مخصصة للزوار');
        }
        if (!data.ownerPassword || data.ownerPassword.length < 4) {
          throw new BadRequestException('كلمة مرور الملف مطلوبة (4 أحرف على الأقل) لإنشاء المالك');
        }
        const profilePasswordHash = await bcrypt.hash(data.ownerPassword, 10);
        owner = await this.prisma.user.create({
          data: {
            username: cleanOwner,
            displayName: cleanOwner,
            passwordHash: profilePasswordHash,
            globalRole: 'USER',
            avatarIndex: Math.floor(Math.random() * 10),
          },
        });
      } else if (owner.username.toLowerCase().startsWith('guest_')) {
        if (!data.ownerPassword || data.ownerPassword.length < 4) {
          throw new BadRequestException('كلمة مرور الزائر مطلوبة (4 أحرف على الأقل)');
        }
        ownerRoomPasswordHash = await bcrypt.hash(data.ownerPassword, 10);
      }
      ownerUserId = owner.id;
    }

    const plan = data.planId ? await this.prisma.roomPlan.findUnique({ where: { id: data.planId } }) : null;
    const room = await this.prisma.room.create({
      data: {
        title: data.title,
        topic: data.topic || '',
        zoneId: data.zoneId,
        planId: data.planId || 'GOLD',
        ownerUserId,
        capacity: data.capacity || plan?.capacity || 70,
        isFeatured: Boolean(data.isFeatured),
      },
      include: { zone: true, plan: true },
    });

    if (ownerUserId) {
      await this.prisma.roomAccount.create({
        data: {
          roomId: room.id,
          userId: ownerUserId,
          rank: 'OWNER',
          username: cleanOwner!,
          passwordHash: ownerRoomPasswordHash,
          hasRootPanel: true,
          isMasterRoot: true,
        },
      });
    }
    return room;
  }

  async deleteRoom(id: string) {
    await this.prisma.room.delete({ where: { id } });
    return { message: 'تم حذف الغرفة بنجاح' };
  }

  async updateRoom(
    id: string,
    data: {
      title?: string;
      topic?: string;
      welcomeMessage?: string;
      zoneId?: string;
      planId?: string;
      capacity?: number;
      isFeatured?: boolean;
      isActive?: boolean;
    },
  ) {
    const updateData: Record<string, any> = {};
    if (data.title !== undefined) {
      const clean = data.title.trim();
      if (!clean) throw new BadRequestException('اسم الغرفة مطلوب');
      updateData.title = clean;
    }
    if (data.topic !== undefined) updateData.topic = data.topic.trim();
    if (data.welcomeMessage !== undefined) updateData.welcomeMessage = data.welcomeMessage.trim();
    if (data.zoneId !== undefined) updateData.zoneId = data.zoneId;
    if (data.planId !== undefined) updateData.planId = data.planId;
    if (data.capacity !== undefined) {
      const cap = Math.max(10, Math.min(2000, Math.round(Number(data.capacity))));
      if (Number.isFinite(cap)) updateData.capacity = cap;
    }
    if (data.isFeatured !== undefined) updateData.isFeatured = Boolean(data.isFeatured);
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);

    return this.prisma.room.update({
      where: { id },
      data: updateData,
      include: {
        zone: true,
        plan: true,
        owner: { select: { id: true, username: true, displayName: true } },
        _count: { select: { participants: true, accounts: true } },
      },
    });
  }

  async getRoomAccounts(roomId: string) {
    return this.prisma.roomAccount.findMany({
      where: { roomId, rank: { in: ['OWNER', 'MASTER_ROOT', 'ROOT'] } },
      include: { user: { select: { id: true, username: true, displayName: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addRoomAccount(roomId: string, data: { username: string; password?: string; rank?: string; isMasterGirl?: boolean }) {
    const clean = data.username?.trim();
    if (!clean) throw new BadRequestException('اسم المستخدم مطلوب');
    const allowedRootRanks = ['OWNER', 'MASTER_ROOT', 'ROOT'];
    const rank = allowedRootRanks.includes(data.rank || '') ? data.rank! : 'ROOT';
    const suppliedPassword = typeof data.password === 'string' ? data.password.trim() : '';
    let user = await this.prisma.user.findUnique({ where: { username: clean } });
    if (!user) {
      if (clean.toLowerCase().startsWith('guest_')) {
        throw new BadRequestException('الأسماء التي تبدأ بـ guest_ مخصصة للزوار');
      }
      if (suppliedPassword.length < 4) {
        throw new BadRequestException('كلمة مرور الملف مطلوبة (4 أحرف على الأقل) لإنشاء ملف جديد');
      }
      const profilePasswordHash = await bcrypt.hash(suppliedPassword, 10);
      user = await this.prisma.user.create({
        data: { username: clean, displayName: clean, passwordHash: profilePasswordHash, globalRole: 'USER' },
      });
    }
    const existingAccount = await this.prisma.roomAccount.findUnique({
      where: { roomId_userId: { roomId, userId: user.id } },
    });
    let roomPasswordHash: string | null = null;
    if (user.username.startsWith('guest_')) {
      if (suppliedPassword && suppliedPassword.length < 4) {
        throw new BadRequestException('كلمة مرور الزائر يجب أن تكون 4 أحرف على الأقل');
      }
      roomPasswordHash = suppliedPassword
        ? await bcrypt.hash(suppliedPassword, 10)
        : existingAccount?.passwordHash ?? null;
      if (!roomPasswordHash) throw new BadRequestException('كلمة مرور الزائر مطلوبة (4 أحرف على الأقل)');
    }
    return this.prisma.roomAccount.upsert({
      where: { roomId_userId: { roomId, userId: user.id } },
      update: {
        rank,
        username: clean,
        passwordHash: roomPasswordHash,
        hasRootPanel: ['OWNER', 'MASTER_ROOT', 'ROOT'].includes(rank),
        isMasterRoot: rank === 'MASTER_ROOT',
        isMasterGirl: Boolean(data.isMasterGirl),
      },
      create: {
        roomId,
        userId: user.id,
        rank,
        username: clean,
        passwordHash: roomPasswordHash,
        hasRootPanel: ['OWNER', 'MASTER_ROOT', 'ROOT'].includes(rank),
        isMasterRoot: rank === 'MASTER_ROOT',
        isMasterGirl: Boolean(data.isMasterGirl),
      },
    });
  }

  async updateRoomAccount(accountId: string, data: { rank?: string; password?: string }) {
    const account = await this.prisma.roomAccount.findUnique({
      where: { id: accountId },
      include: { user: { select: { username: true } } },
    });
    if (!account) throw new NotFoundException('حساب الغرفة غير موجود');
    const updateData: any = {};
    if (data.rank) {
      updateData.rank = data.rank;
      updateData.hasRootPanel = ['OWNER', 'MASTER_ROOT', 'ROOT'].includes(data.rank);
      updateData.isMasterRoot = data.rank === 'MASTER_ROOT';
      if (!account.user.username.startsWith('guest_')) updateData.passwordHash = null;
    }
    if (data.password && data.password.length >= 4) {
      if (!account.user.username.startsWith('guest_')) {
        throw new BadRequestException('هذا الملف يستخدم كلمة مروره الشخصية؛ غيّرها من إعدادات الملف');
      }
      updateData.passwordHash = await bcrypt.hash(data.password, 10);
    }
    return this.prisma.roomAccount.update({ where: { id: accountId }, data: updateData });
  }

  async deleteRoomAccount(accountId: string) {
    await this.prisma.roomAccount.delete({ where: { id: accountId } });
    return { ok: true };
  }

  async getZones() {
    return this.prisma.zone.findMany({
      orderBy: { displayOrder: 'asc' },
      include: { _count: { select: { rooms: true } } },
    });
  }

  async createZone(data: { nameAr: string; icon?: string; displayOrder?: number }) {
    const nameAr = data.nameAr?.trim();
    if (!nameAr) throw new BadRequestException('اسم القسم مطلوب');
    const nameEn = nameAr.replace(/\s+/g, '-').toLowerCase() + '-' + Date.now().toString(36);
    return this.prisma.zone.create({
      data: {
        nameAr,
        nameEn,
        icon: data.icon?.trim() || '💬',
        displayOrder: Number(data.displayOrder) || 0,
      },
    });
  }

  async updateZone(id: string, data: { nameAr?: string; icon?: string; displayOrder?: number }) {
    const updateData: Record<string, any> = {};
    if (data.nameAr !== undefined) {
      const clean = data.nameAr.trim();
      if (!clean) throw new BadRequestException('اسم القسم مطلوب');
      updateData.nameAr = clean;
    }
    if (data.icon !== undefined) updateData.icon = data.icon.trim() || '💬';
    if (data.displayOrder !== undefined) updateData.displayOrder = Number(data.displayOrder) || 0;
    return this.prisma.zone.update({ where: { id }, data: updateData });
  }

  async deleteZone(id: string) {
    const count = await this.prisma.room.count({ where: { zoneId: id } });
    if (count > 0) {
      throw new BadRequestException('لا يمكن حذف قسم يحتوي على غرف نشطة؛ انقل الغرف أولاً');
    }
    await this.prisma.zone.delete({ where: { id } });
    return { ok: true };
  }

  async getReports(status?: string) {
    const reports = await this.prisma.roomReport.findMany({
      where: status && status !== 'ALL' ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        roomId: true,
        reporterId: true,
        reportedUserId: true,
        reportedName: true,
        sourceType: true,
        reason: true,
        details: true,
        status: true,
        resolvedById: true,
        resolvedNote: true,
        createdAt: true,
        resolvedAt: true,
        room: { select: { id: true, title: true } },
        reporter: { select: { id: true, username: true, displayName: true } },
        reportedUser: { select: { id: true, username: true, displayName: true, isBanned: true } },
        resolvedBy: { select: { id: true, username: true, displayName: true } },
      },
    });
    return reports.map((report) => ({
      ...report,
      messageText: 'محتوى الرسالة غير محفوظ',
      contextJson: null,
      context: [],
    }));
  }

  async resolveReport(
    id: string,
    adminId: string,
    body: { status: 'RESOLVED' | 'DISMISSED' | 'PENDING'; resolvedNote?: string; banReportedUser?: boolean },
  ) {
    const report = await this.prisma.roomReport.findUnique({
      where: { id },
      select: { id: true, reportedUserId: true },
    });
    if (!report) throw new NotFoundException('البلاغ غير موجود');

    const allowed = new Set(['PENDING', 'RESOLVED', 'DISMISSED']);
    const nextStatus = allowed.has(body.status) ? body.status : 'RESOLVED';

    if (body.banReportedUser && report.reportedUserId) {
      await this.prisma.user.update({
        where: { id: report.reportedUserId },
        data: { isBanned: true },
      });
    }

    const updated = await this.prisma.roomReport.update({
      where: { id },
      data: {
        status: nextStatus,
        resolvedById: nextStatus === 'PENDING' ? null : adminId,
        resolvedNote: body.resolvedNote?.trim() || null,
        resolvedAt: nextStatus === 'PENDING' ? null : new Date(),
      },
      select: {
        id: true,
        roomId: true,
        reporterId: true,
        reportedUserId: true,
        reportedName: true,
        sourceType: true,
        reason: true,
        details: true,
        status: true,
        resolvedById: true,
        resolvedNote: true,
        createdAt: true,
        resolvedAt: true,
        room: { select: { id: true, title: true } },
        reporter: { select: { id: true, username: true, displayName: true } },
        reportedUser: { select: { id: true, username: true, displayName: true, isBanned: true } },
      },
    });
    return { ...updated, messageText: 'محتوى الرسالة غير محفوظ', contextJson: null, context: [] };
  }
}
