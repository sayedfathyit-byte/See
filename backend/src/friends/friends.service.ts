import { Injectable, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';

const PROFILE_BADGES = new Set(['ROYAL', 'GOLD', 'SILVER']);

@Injectable()
export class FriendsService {
  constructor(private prisma: PrismaService) {}

  private isProfileOwner(u: { nameBadge: string; globalRole?: string }) {
    return PROFILE_BADGES.has(u.nameBadge) || u.globalRole === 'SUPER_ADMIN';
  }

  private async assertProfileOwner(userId: string, errorMsg = 'نظام الأصدقاء متاح لأصحاب الملفات فقط') {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, displayName: true, username: true, avatarIndex: true, nameBadge: true, globalRole: true, isBanned: true },
    });
    if (!user || user.isBanned) throw new NotFoundException('المستخدم غير موجود');
    if (!this.isProfileOwner(user)) throw new ForbiddenException(errorMsg);
    return user;
  }

  async getStatus(myId: string, targetUserId: string) {
    if (myId === targetUserId) return { status: 'SELF' };
    const [me, target] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: myId }, select: { nameBadge: true, globalRole: true } }),
      this.prisma.user.findUnique({ where: { id: targetUserId }, select: { nameBadge: true, globalRole: true } }),
    ]);
    if (!me || !target || !this.isProfileOwner(me) || !this.isProfileOwner(target)) {
      return { status: 'NOT_ELIGIBLE' };
    }

    const row = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: myId, addresseeId: targetUserId },
          { requesterId: targetUserId, addresseeId: myId },
        ],
      },
    });
    if (!row) return { status: 'NONE' };
    if (row.status === 'ACCEPTED') return { status: 'ACCEPTED', requestId: row.id };
    if (row.status === 'PENDING') {
      return {
        status: row.requesterId === myId ? 'PENDING_SENT' : 'PENDING_RECEIVED',
        requestId: row.id,
      };
    }
    return { status: row.status, requestId: row.id };
  }

  async listFriends(myId: string) {
    await this.assertProfileOwner(myId);
    const rows = await this.prisma.friendship.findMany({
      where: {
        OR: [{ requesterId: myId }, { addresseeId: myId }],
      },
      include: {
        requester: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarIndex: true,
            avatarUrl: true,
            nameBadge: true,
            mood: true,
            showOnlineRoomToFriends: true,
          },
        },
        addressee: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarIndex: true,
            avatarUrl: true,
            nameBadge: true,
            mood: true,
            showOnlineRoomToFriends: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const acceptedIds: string[] = [];
    const friendsRaw: any[] = [];
    const incomingRequests: any[] = [];
    const outgoingRequests: any[] = [];

    for (const r of rows) {
      if (r.status === 'ACCEPTED') {
        const friend = r.requesterId === myId ? r.addressee : r.requester;
        acceptedIds.push(friend.id);
        friendsRaw.push({ requestId: r.id, friend });
      } else if (r.status === 'PENDING') {
        if (r.addresseeId === myId) {
          incomingRequests.push({ requestId: r.id, user: r.requester, createdAt: r.createdAt });
        } else {
          outgoingRequests.push({ requestId: r.id, user: r.addressee, createdAt: r.createdAt });
        }
      }
    }

    const activeParticipants = acceptedIds.length
      ? await this.prisma.roomParticipant.findMany({
          where: { userId: { in: acceptedIds } },
          select: {
            userId: true,
            room: { select: { id: true, title: true } },
          },
        })
      : [];

    const roomByUser = new Map<string, { id: string; title: string }>();
    for (const p of activeParticipants) {
      if (p.room && !roomByUser.has(p.userId)) {
        roomByUser.set(p.userId, p.room);
      }
    }

    const friends = friendsRaw.map(({ requestId, friend }) => {
      const online = ChatGateway.isUserOnline(friend.id) || roomByUser.has(friend.id);
      const currentRoom = online && friend.showOnlineRoomToFriends ? roomByUser.get(friend.id) || null : null;
      return {
        requestId,
        id: friend.id,
        username: friend.username,
        displayName: friend.displayName,
        avatarIndex: friend.avatarIndex,
        avatarUrl: friend.avatarUrl,
        nameBadge: friend.nameBadge,
        mood: friend.mood,
        isOnline: online,
        currentRoom,
      };
    });

    friends.sort((a, b) => Number(b.isOnline) - Number(a.isOnline));

    return { friends, incomingRequests, outgoingRequests };
  }

  async sendRequest(myId: string, targetUserId: string) {
    if (myId === targetUserId) throw new BadRequestException('لا يمكنك إضافة نفسك كصديق');
    const [me, target] = await Promise.all([
      this.assertProfileOwner(myId),
      this.assertProfileOwner(targetUserId, 'يمكن إضافة أصحاب الملفات فقط كأصدقاء'),
    ]);

    const existing = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: myId, addresseeId: targetUserId },
          { requesterId: targetUserId, addresseeId: myId },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'ACCEPTED') throw new BadRequestException('أنتما أصدقاء بالفعل');
      if (existing.status === 'PENDING' && existing.requesterId === myId) {
        throw new BadRequestException('تم إرسال طلب الصداقة مسبقاً');
      }
      if (existing.status === 'PENDING' && existing.requesterId === targetUserId) {
        const accepted = await this.prisma.friendship.update({
          where: { id: existing.id },
          data: { status: 'ACCEPTED' },
        });
        ChatGateway.emitToUser(targetUserId, 'FriendRequestAccepted', {
          byUserId: me.id,
          byName: me.displayName,
        });
        return { ok: true, status: 'ACCEPTED', request: accepted };
      }
    }

    const created = await this.prisma.friendship.create({
      data: { requesterId: myId, addresseeId: targetUserId, status: 'PENDING' },
    });

    ChatGateway.emitToUser(targetUserId, 'FriendRequestReceived', {
      requestId: created.id,
      fromUser: {
        id: me.id,
        displayName: me.displayName,
        avatarIndex: me.avatarIndex,
        nameBadge: me.nameBadge,
      },
    });

    return { ok: true, status: 'PENDING_SENT', request: created, targetName: target.displayName };
  }

  async respondRequest(myId: string, requestId: string, action: 'ACCEPT' | 'REJECT') {
    await this.assertProfileOwner(myId);
    const reqRow = await this.prisma.friendship.findUnique({ where: { id: requestId } });
    if (!reqRow || reqRow.addresseeId !== myId || reqRow.status !== 'PENDING') {
      throw new NotFoundException('طلب الصداقة غير موجود');
    }

    if (action === 'REJECT') {
      await this.prisma.friendship.delete({ where: { id: requestId } });
      return { ok: true, status: 'REJECTED' };
    }

    const updated = await this.prisma.friendship.update({
      where: { id: requestId },
      data: { status: 'ACCEPTED' },
    });
    const me = await this.prisma.user.findUnique({ where: { id: myId }, select: { displayName: true } });
    ChatGateway.emitToUser(reqRow.requesterId, 'FriendRequestAccepted', {
      byUserId: myId,
      byName: me?.displayName || 'صديقك',
    });
    return { ok: true, status: 'ACCEPTED', request: updated };
  }

  async removeFriend(myId: string, friendUserId: string) {
    await this.assertProfileOwner(myId);
    await this.prisma.friendship.deleteMany({
      where: {
        OR: [
          { requesterId: myId, addresseeId: friendUserId },
          { requesterId: friendUserId, addresseeId: myId },
        ],
      },
    });
    return { ok: true };
  }
}
