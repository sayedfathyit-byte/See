import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { AVATAR_COUNT } from '../common/avatar.constants';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        avatarUrl: true,
        avatarIndex: true,
        nameBadge: true,
        photoUrl: true,
        bannerUrl: true,
        bio: true,
        gender: true,
        age: true,
        mood: true,
        countryCode: true,
        globalRole: true,
        showOnlineRoomToFriends: true,
        coinsBalance: true,
        createdAt: true,
      },
    });
    if (!user) throw new NotFoundException('المستخدم غير موجود');
    return user;
  }

  async updateSettings(userId: string, data: { showOnlineRoomToFriends?: boolean; acceptPrivateMessages?: boolean }) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(typeof data.showOnlineRoomToFriends === 'boolean' && { showOnlineRoomToFriends: data.showOnlineRoomToFriends }),
        ...(typeof data.acceptPrivateMessages === 'boolean' && { acceptPrivateMessages: data.acceptPrivateMessages }),
      },
      select: { id: true, showOnlineRoomToFriends: true, acceptPrivateMessages: true },
    });
  }

  async getPublicProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        avatarIndex: true,
        nameBadge: true,
        photoUrl: true,
        bannerUrl: true,
        bio: true,
        gender: true,
        age: true,
        mood: true,
        countryCode: true,
        globalRole: true,
        showOnlineRoomToFriends: true,
        coinsBalance: true,
        createdAt: true,
      },
    });
    if (!user) throw new NotFoundException('المستخدم غير موجود');
    if (user.nameBadge === 'NONE' && user.globalRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException('هذا الحساب لا يملك ملفاً شخصياً معتمداً');
    }
    return user;
  }

  async updateProfile(
    userId: string,
    data: {
      displayName?: string;
      email?: string;
      countryCode?: string;
      photoUrl?: string;
      bannerUrl?: string;
      bio?: string;
      gender?: string;
      age?: number | null;
      mood?: string;
    },
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { nameBadge: true, globalRole: true },
    });
    if (!existing) throw new NotFoundException('المستخدم غير موجود');
    if (existing.nameBadge === 'NONE' && existing.globalRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException('الملفات الشخصية متاحة فقط للحسابات المعتمدة من إدارة الشات');
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(existing.globalRole === 'SUPER_ADMIN' && data.displayName !== undefined && { displayName: data.displayName }),
        ...(data.email !== undefined && { email: data.email }),
        ...(data.countryCode !== undefined && { countryCode: data.countryCode }),
        ...(data.photoUrl !== undefined && { photoUrl: data.photoUrl }),
        ...(data.bannerUrl !== undefined && { bannerUrl: data.bannerUrl }),
        ...(data.bio !== undefined && { bio: data.bio }),
        ...(data.gender !== undefined && { gender: data.gender }),
        ...(data.age !== undefined && { age: data.age }),
        ...(data.mood !== undefined && { mood: data.mood }),
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        avatarUrl: true,
        avatarIndex: true,
        nameBadge: true,
        photoUrl: true,
        bannerUrl: true,
        bio: true,
        gender: true,
        age: true,
        mood: true,
        countryCode: true,
        globalRole: true,
      },
    });
  }

  async updateAvatar(userId: string, data: { avatarUrl?: string; avatarIndex?: number }) {
    if (data.avatarIndex !== undefined && (!Number.isInteger(data.avatarIndex) || data.avatarIndex < 0 || data.avatarIndex >= AVATAR_COUNT)) {
      throw new BadRequestException('الصورة المختارة غير صالحة');
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.avatarUrl !== undefined && { avatarUrl: data.avatarUrl }),
        ...(data.avatarIndex !== undefined && { avatarIndex: data.avatarIndex }),
      },
      select: { id: true, avatarUrl: true, avatarIndex: true },
    });
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('المستخدم غير موجود');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('كلمة المرور الحالية غير صحيحة');
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    return { ok: true, message: 'تم تغيير كلمة المرور بنجاح' };
  }

  async getFileProfile(fileUserId: string, visitorId?: string, roomId?: string) {
    const user = await this.getPublicProfile(fileUserId);

    if (visitorId && visitorId !== fileUserId) {
      await this.prisma.fileVisitor
        .upsert({
          where: { fileUserId_visitorId: { fileUserId, visitorId } },
          update: { viewedAt: new Date(), ...(roomId ? { roomId } : {}) },
          create: { fileUserId, visitorId, ...(roomId ? { roomId } : {}) },
        })
        .catch(() => {});
    }

    const [visitorsCount, photos, rawPosts, sentAgg, receivedGrouped] = await Promise.all([
      this.prisma.fileVisitor.count({ where: { fileUserId } }),
      this.prisma.filePhoto.findMany({
        where: { userId: fileUserId },
        orderBy: { createdAt: 'desc' },
        take: 24,
      }),
      this.prisma.filePost.findMany({
        where: { fileUserId },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: {
          author: {
            select: { id: true, username: true, displayName: true, photoUrl: true, avatarIndex: true, nameBadge: true },
          },
          _count: { select: { likes: true } },
          likes: visitorId ? { where: { userId: visitorId }, select: { id: true } } : false,
          comments: {
            orderBy: { createdAt: 'asc' },
            include: {
              author: {
                select: { id: true, username: true, displayName: true, photoUrl: true, avatarIndex: true, nameBadge: true },
              },
            },
          },
        },
      }),
      this.prisma.giftLog.aggregate({
        where: { senderId: fileUserId },
        _sum: { quantity: true },
      }),
      this.prisma.giftLog.groupBy({
        by: ['giftId'],
        where: { receiverId: fileUserId },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
      }),
    ]);

    const giftIds = receivedGrouped.map((g) => g.giftId);
    const giftRows = giftIds.length
      ? await this.prisma.gift.findMany({
          where: { id: { in: giftIds } },
          select: { id: true, nameAr: true, iconUrl: true, lottieUrl: true, category: true, price: true },
        })
      : [];
    const giftMap = new Map(giftRows.map((g) => [g.id, g]));
    const receivedGifts = receivedGrouped
      .map((row) => {
        const g = giftMap.get(row.giftId);
        if (!g) return null;
        return {
          giftId: g.id,
          nameAr: g.nameAr,
          iconUrl: g.iconUrl,
          lottieUrl: g.lottieUrl,
          category: g.category,
          price: g.price,
          count: row._sum.quantity || 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x && x.count > 0));

    const receivedTotal = receivedGifts.reduce((sum, item) => sum + item.count, 0);
    const sentTotal = sentAgg._sum.quantity || 0;

    const posts = rawPosts.map((p: any) => ({
      id: p.id,
      fileUserId: p.fileUserId,
      authorId: p.authorId,
      text: p.text,
      createdAt: p.createdAt,
      author: p.author,
      likesCount: p._count?.likes ?? 0,
      likedByMe: Array.isArray(p.likes) ? p.likes.length > 0 : false,
      comments: p.comments || [],
    }));

    return {
      user,
      visitorsCount,
      photos,
      posts,
      giftStats: {
        receivedTotal,
        sentTotal,
        receivedGifts,
      },
    };
  }

  async createFilePost(fileUserId: string, authorId: string, text: string) {
    if (fileUserId !== authorId) {
      throw new ForbiddenException('صاحب الملف فقط يمكنه إنشاء منشورات في ملفه');
    }
    const cleanText = text?.trim();
    if (!cleanText || cleanText.length > 500) {
      throw new BadRequestException('نص المنشور مطلوب (الحد الأقصى 500 حرف)');
    }
    await this.getPublicProfile(fileUserId);
    const created = await this.prisma.filePost.create({
      data: { fileUserId, authorId, text: cleanText },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, photoUrl: true, avatarIndex: true, nameBadge: true },
        },
      },
    });
    return { ...created, likesCount: 0, likedByMe: false, comments: [] };
  }

  async togglePostLike(postId: string, userId: string) {
    const post = await this.prisma.filePost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('المنشور غير موجود');
    const existing = await this.prisma.filePostLike.findUnique({
      where: { postId_userId: { postId, userId } },
    });
    let liked = false;
    if (existing) {
      await this.prisma.filePostLike.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.filePostLike.create({ data: { postId, userId } });
      liked = true;
    }
    const likesCount = await this.prisma.filePostLike.count({ where: { postId } });
    return { liked, likesCount };
  }

  async createPostComment(postId: string, authorId: string, text: string) {
    const cleanText = text?.trim();
    if (!cleanText || cleanText.length > 300) {
      throw new BadRequestException('نص التعليق مطلوب (الحد الأقصى 300 حرف)');
    }
    const [post, author] = await Promise.all([
      this.prisma.filePost.findUnique({ where: { id: postId } }),
      this.prisma.user.findUnique({ where: { id: authorId }, select: { id: true, nameBadge: true } }),
    ]);
    if (!post) throw new NotFoundException('المنشور غير موجود');
    if (!author || !author.nameBadge || author.nameBadge === 'NONE') {
      throw new ForbiddenException('التعليق متاح لأصحاب الملفات الشخصية فقط');
    }
    return this.prisma.filePostComment.create({
      data: { postId, authorId, text: cleanText },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, photoUrl: true, avatarIndex: true, nameBadge: true },
        },
      },
    });
  }

  async deletePostComment(commentId: string, actorId: string) {
    const comment = await this.prisma.filePostComment.findUnique({
      where: { id: commentId },
      include: { post: true },
    });
    if (!comment) throw new NotFoundException('التعليق غير موجود');
    if (comment.authorId !== actorId && comment.post.fileUserId !== actorId) {
      throw new ForbiddenException('غير مصرح');
    }
    await this.prisma.filePostComment.delete({ where: { id: commentId } });
    return { ok: true };
  }

  async addFilePhoto(userId: string, url: string, caption?: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { nameBadge: true } });
    if (!user || !user.nameBadge || user.nameBadge === 'NONE') {
      throw new ForbiddenException('رفع الصور في الملف متاح لأصحاب الملفات فقط');
    }
    if (!url?.trim()) throw new BadRequestException('رابط الصورة مطلوب');
    return this.prisma.filePhoto.create({
      data: { userId, url: url.trim(), caption: caption?.trim() || undefined },
    });
  }

  async deleteFilePhoto(photoId: string, userId: string) {
    const photo = await this.prisma.filePhoto.findUnique({ where: { id: photoId } });
    if (!photo) throw new NotFoundException('الصورة غير موجودة');
    if (photo.userId !== userId) throw new ForbiddenException('غير مصرح');
    await this.prisma.filePhoto.delete({ where: { id: photoId } });
    return { ok: true };
  }

  async deleteFilePost(postId: string, actorId: string) {
    const post = await this.prisma.filePost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('المنشور غير موجود');
    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
      select: { globalRole: true },
    });
    if (post.fileUserId !== actorId && post.authorId !== actorId && actor?.globalRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException('ليس لديك صلاحية حذف هذا المنشور');
    }
    await this.prisma.filePost.delete({ where: { id: postId } });
    return { ok: true };
  }
}
