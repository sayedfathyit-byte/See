import { Injectable, BadRequestException, NotFoundException, ForbiddenException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const PROFILE_BADGES = new Set(['ROYAL', 'GOLD', 'SILVER']);
const MOD_RANKS = new Set(['OWNER', 'MASTER_ROOT', 'ROOT', 'SUPER_ADMIN', 'ADMIN']);

@Injectable()
export class GiftsService implements OnModuleInit {
  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    const signatureGifts = [
      { nameAr: 'وردة', category: 'classic', price: 10, iconUrl: '🌹', durationMs: 2000 },
      { nameAr: 'قهوة', category: 'classic', price: 15, iconUrl: '☕', durationMs: 2500 },
      { nameAr: 'باقة ورد', category: 'classic', price: 25, iconUrl: '💐', durationMs: 2200 },
      { nameAr: 'قلب متوهج', category: 'classic', price: 50, iconUrl: '💖', durationMs: 2400 },
      { nameAr: 'كأس البطولة', category: 'premium', price: 150, iconUrl: '🏆', durationMs: 3500 },
      { nameAr: 'سيارة رياضية', category: 'premium', price: 250, iconUrl: '🏎️', durationMs: 4000 },
      { nameAr: 'خاتم ملكي', category: 'premium', price: 300, iconUrl: '💍', durationMs: 3500 },
      { nameAr: 'طيارة خاصة', category: 'premium', price: 500, iconUrl: '✈️', durationMs: 4500 },
      { nameAr: 'ألماسة فاخرة', category: 'vip', price: 600, iconUrl: '💎', durationMs: 5000 },
      { nameAr: 'ألعاب نارية', category: 'vip', price: 1000, iconUrl: '🎆', durationMs: 5000 },
      { nameAr: 'تنين ناري', category: 'vip', price: 1200, iconUrl: '🐉', durationMs: 5500 },
      { nameAr: 'هدية ملكية', category: 'vip', price: 1500, iconUrl: '🎁', durationMs: 5000 },
      { nameAr: 'قصر ملكي', category: 'vip', price: 2500, iconUrl: '🏰', durationMs: 6000 },
    ];
    try {
      const existing = await this.prisma.gift.findMany({ select: { nameAr: true } });
      const existingNames = new Set(existing.map((g) => g.nameAr));
      const missing = signatureGifts.filter((g) => !existingNames.has(g.nameAr));
      if (missing.length > 0) {
        await this.prisma.gift.createMany({ data: missing });
      }
    } catch {}
  }

  async getCatalog() {
    return this.prisma.gift.findMany({ where: { isActive: true }, orderBy: { price: 'asc' } });
  }

  async getBalance(userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { coinsBalance: true, giftsScore: true } });
    if (!u) throw new NotFoundException('المستخدم غير موجود');
    return u;
  }

  async sendGift(senderId: string, receiverId: string, roomId: string, giftId: string, quantity: number, note?: string) {
    if (senderId === receiverId) throw new BadRequestException('لا يمكنك إرسال هدية لنفسك');
    const q = Math.max(1, Math.min(quantity || 1, 10));
    const gift = await this.prisma.gift.findUnique({ where: { id: giftId } });
    if (!gift || !gift.isActive) throw new NotFoundException('الهدية غير موجودة');
    const totalCost = gift.price * q;
    const convertAmount = gift.isConvertible ? Math.floor(gift.price * q * (gift.convertRate ?? 0.7)) : 0;

    const sender = await this.prisma.user.findUnique({ where: { id: senderId }, select: { coinsBalance: true, username: true } });
    if (!sender || sender.coinsBalance < totalCost) throw new BadRequestException('رصيد غير كافٍ');

    const log = await this.prisma.$transaction(async (tx) => {
      const debit = await tx.user.updateMany({
        where: { id: senderId, coinsBalance: { gte: totalCost } },
        data: { coinsBalance: { decrement: totalCost } },
      });
      if (debit.count !== 1) throw new BadRequestException('رصيد غير كافٍ');
      if (convertAmount > 0) {
        await tx.user.update({ where: { id: receiverId }, data: { coinsBalance: { increment: convertAmount }, giftsScore: { increment: q } } });
      }
      const created = await tx.giftLog.create({
        data: { roomId, senderId, receiverId, giftId, quantity: q, totalCost, note: note?.trim() || null },
        include: { gift: true, sender: { select: { id: true, displayName: true, avatarIndex: true } }, receiver: { select: { id: true, displayName: true, avatarIndex: true } } },
      });
      await tx.coinTransaction.create({ data: { userId: senderId, amount: -totalCost, type: 'GIFT_SEND', note: `هدية: ${gift.nameAr} x${q}` } });
      if (convertAmount > 0) {
        await tx.coinTransaction.create({ data: { userId: receiverId, amount: convertAmount, type: 'GIFT_RECEIVE', note: `استلام هدية: ${gift.nameAr} x${q}` } });
      }
      return created;
    });

    return log;
  }

  async getHistory(userId: string, type: 'sent' | 'received' = 'received') {
    const where = type === 'sent' ? { senderId: userId } : { receiverId: userId };
    return this.prisma.giftLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { gift: true, sender: { select: { id: true, displayName: true, avatarIndex: true } }, receiver: { select: { id: true, displayName: true, avatarIndex: true } }, room: { select: { id: true, title: true } } },
    });
  }

  async getLeaderboard(roomId?: string) {
    const where = roomId ? { roomId } : {};
    const sent = await this.prisma.giftLog.groupBy({
      by: ['senderId'],
      where,
      _sum: { totalCost: true, quantity: true },
      orderBy: { _sum: { totalCost: 'desc' } },
      take: 10,
    });
    const received = await this.prisma.giftLog.groupBy({
      by: ['receiverId'],
      where,
      _sum: { totalCost: true, quantity: true },
      orderBy: { _sum: { totalCost: 'desc' } },
      take: 10,
    });
    const senderIds = sent.map(s => s.senderId);
    const receiverIds = received.map(r => r.receiverId);
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...senderIds, ...receiverIds] } },
      select: { id: true, displayName: true, avatarIndex: true, nameBadge: true },
    });
    const userMap = new Map(users.map(u => [u.id, u]));
    return {
      topSenders: sent.map(s => ({ user: userMap.get(s.senderId), totalCost: s._sum.totalCost || 0, quantity: s._sum.quantity || 0 })),
      topReceivers: received.map(r => ({ user: userMap.get(r.receiverId), totalCost: r._sum.totalCost || 0, quantity: r._sum.quantity || 0 })),
    };
  }

  // Admin
  private sanitizeGiftPayload(data: any, isCreate = false) {
    const allowedCategories = new Set(['classic', 'premium', 'vip']);
    const payload: Record<string, any> = {};
    if (isCreate || data.nameAr !== undefined) {
      const nameAr = String(data.nameAr ?? '').trim();
      if (!nameAr) throw new BadRequestException('اسم الهدية مطلوب');
      payload.nameAr = nameAr;
    }
    if (isCreate || data.category !== undefined) {
      const cat = String(data.category ?? 'classic').toLowerCase();
      payload.category = allowedCategories.has(cat) ? cat : 'classic';
    }
    if (isCreate || data.price !== undefined) {
      const price = Math.max(1, Math.round(Number(data.price)));
      if (!Number.isFinite(price)) throw new BadRequestException('سعر الهدية غير صالح');
      payload.price = price;
    }
    if (data.iconUrl !== undefined) payload.iconUrl = String(data.iconUrl || '🎁').trim();
    if (data.lottieUrl !== undefined) payload.lottieUrl = data.lottieUrl ? String(data.lottieUrl).trim() : null;
    if (isCreate || data.durationMs !== undefined) {
      const def = payload.category === 'vip' ? 5000 : payload.category === 'premium' ? 3500 : 2000;
      const dur = Math.max(800, Math.min(15000, Math.round(Number(data.durationMs || def))));
      payload.durationMs = Number.isFinite(dur) ? dur : def;
    }
    if (data.isConvertible !== undefined) payload.isConvertible = Boolean(data.isConvertible);
    if (data.convertRate !== undefined) {
      const rate = Math.max(0, Math.min(1, Number(data.convertRate)));
      payload.convertRate = Number.isFinite(rate) ? rate : 0.7;
    }
    if (data.isActive !== undefined) payload.isActive = Boolean(data.isActive);
    return payload;
  }

  async createGift(data: any) {
    const payload = this.sanitizeGiftPayload(data, true);
    return this.prisma.gift.create({ data: payload as any });
  }
  async updateGift(id: string, data: any) {
    const payload = this.sanitizeGiftPayload(data, false);
    return this.prisma.gift.update({ where: { id }, data: payload });
  }
  async deleteGift(id: string, permanent = false) {
    if (permanent) {
      const logsCount = await this.prisma.giftLog.count({ where: { giftId: id } });
      if (logsCount === 0) {
        await this.prisma.gift.delete({ where: { id } });
        return { ok: true, deleted: true };
      }
    }
    return this.prisma.gift.update({ where: { id }, data: { isActive: false } });
  }
  async topupBalance(userId: string, amount: number, note?: string) {
    const amt = Math.round(Number(amount));
    if (!Number.isFinite(amt) || amt === 0) throw new BadRequestException('المبلغ غير صالح');
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { id: userId }, data: { coinsBalance: { increment: amt } } });
      await tx.coinTransaction.create({ data: { userId, amount: amt, type: 'ADMIN_ADJUST', note: note || 'منح رصيد من الإدارة' } });
      return user;
    });
  }

  async transferCoinsToRoomMod(senderId: string, roomId: string, receiverId: string, amount: number, note?: string) {
    if (senderId === receiverId) throw new BadRequestException('لا يمكنك تحويل رصيد لنفسك');
    const amt = Math.floor(Number(amount));
    if (!Number.isFinite(amt) || amt < 1) throw new BadRequestException('الحد الأدنى للمنح 1 عملة');

    const sender = await this.prisma.user.findUnique({
      where: { id: senderId },
      select: { id: true, displayName: true, nameBadge: true, globalRole: true, coinsBalance: true },
    });
    if (!sender) throw new NotFoundException('المرسل غير موجود');
    if (!PROFILE_BADGES.has(sender.nameBadge) && sender.globalRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException('منح العملات متاح لأصحاب الملفات فقط');
    }
    if (sender.coinsBalance < amt) {
      throw new BadRequestException('رصيدك غير كافٍ');
    }

    const [room, receiverAccount, receiver] = await Promise.all([
      this.prisma.room.findUnique({ where: { id: roomId }, select: { id: true, ownerUserId: true } }),
      this.prisma.roomAccount.findUnique({ where: { roomId_userId: { roomId, userId: receiverId } } }),
      this.prisma.user.findUnique({ where: { id: receiverId }, select: { id: true, displayName: true } }),
    ]);
    if (!room || !receiver) throw new NotFoundException('الغرفة أو العضو غير موجود');
    const isMod = room.ownerUserId === receiverId || (receiverAccount && MOD_RANKS.has(receiverAccount.rank));
    if (!isMod) {
      throw new ForbiddenException('يمكنك منح العملات لمشرفي الغرفة فقط');
    }

    const cleanNote = note?.trim() || null;
    const result = await this.prisma.$transaction(async (tx) => {
      const debit = await tx.user.updateMany({
        where: { id: senderId, coinsBalance: { gte: amt } },
        data: { coinsBalance: { decrement: amt } },
      });
      if (debit.count !== 1) throw new BadRequestException('رصيدك غير كافٍ');
      const updatedSender = await tx.user.findUniqueOrThrow({ where: { id: senderId }, select: { coinsBalance: true } });
      const updatedReceiver = await tx.user.update({
        where: { id: receiverId },
        data: { coinsBalance: { increment: amt } },
        select: { coinsBalance: true },
      });
      await tx.coinTransaction.create({
        data: { userId: senderId, amount: -amt, type: 'TRANSFER_SEND', note: cleanNote || `منح عملات إلى ${receiver.displayName}` },
      });
      await tx.coinTransaction.create({
        data: { userId: receiverId, amount: amt, type: 'TRANSFER_RECEIVE', note: cleanNote || `منحة عملات من ${sender.displayName}` },
      });
      return {
        ok: true,
        amount: amt,
        senderBalance: updatedSender.coinsBalance,
        receiverBalance: updatedReceiver.coinsBalance,
        senderName: sender.displayName,
        receiverName: receiver.displayName,
      };
    });

    return result;
  }

  async getAllGifts() {
    return this.prisma.gift.findMany({ orderBy: { price: 'asc' } });
  }
}
