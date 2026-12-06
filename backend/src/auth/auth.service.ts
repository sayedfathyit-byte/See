import { Injectable, UnauthorizedException, BadRequestException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { AVATAR_COUNT } from '../common/avatar.constants';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async login(dto: { username: string; password: string }) {
    if (typeof dto?.username !== 'string' || typeof dto?.password !== 'string' || !dto.username.trim() || !dto.password) {
      throw new BadRequestException('اسم المستخدم وكلمة المرور مطلوبان');
    }
    const user = await this.prisma.user.findUnique({ where: { username: dto.username } });
    if (!user) throw new UnauthorizedException('اسم المستخدم أو كلمة المرور غير صحيحة');
    if (user.isBanned) throw new UnauthorizedException('تم حظر هذا الحساب');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('اسم المستخدم أو كلمة المرور غير صحيحة');

    const accessToken = this.jwtService.sign({ sub: user.id, username: user.username });
    const { passwordHash, ...safeUser } = user;
    return { ok: true, user: safeUser, accessToken };
  }

  async guestLogin(nickname: string, requestedAvatarIndex?: number) {
    const cleanName = (typeof nickname === 'string' ? nickname : 'زائر').trim().slice(0, 32) || 'زائر';
    const cleanLower = cleanName.toLowerCase();
    const profileOwners = await this.prisma.user.findMany({
      where: {
        nameBadge: { in: ['ROYAL', 'GOLD', 'SILVER'] },
        OR: [
          { username: { contains: cleanLower } },
          { displayName: { contains: cleanLower } },
        ],
      },
      select: { username: true, displayName: true },
    });
    for (const owner of profileOwners) {
      if (owner.username?.trim().toLowerCase() === cleanLower || owner.displayName?.trim().toLowerCase() === cleanLower) {
        throw new ConflictException('هذا الاسم محجوز لصاحب ملف شخصي ولا يمكن الدخول به كزائر');
      }
    }
    const guestUsername = `guest_${uuidv4().slice(0, 8)}`;
    const passwordHash = await bcrypt.hash(uuidv4(), 6);
    const user = await this.prisma.user.create({
      data: {
        username: guestUsername,
        displayName: cleanName,
        passwordHash,
        globalRole: 'USER',
        nameBadge: 'NONE',
        avatarIndex: Number.isInteger(requestedAvatarIndex) && requestedAvatarIndex! >= 0 && requestedAvatarIndex! < AVATAR_COUNT
          ? requestedAvatarIndex!
          : 0,
      },
      select: { id: true, username: true, displayName: true, avatarIndex: true, globalRole: true, nameBadge: true },
    });
    const accessToken = this.jwtService.sign({ sub: user.id, username: user.username });
    return { ok: true, user, accessToken };
  }

  async roomLogin(roomId: string, username: string, password: string, ip?: string, deviceId?: string) {
    if (typeof roomId !== 'string' || !roomId || typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
      throw new BadRequestException('اسم الملف وكلمة المرور مطلوبان');
    }
    const account = await this.prisma.roomAccount.findFirst({
      where: { roomId, username },
      include: { user: true },
    });

    if (account) {
      const hashToCheck = account.user.username.startsWith('guest_')
        ? account.passwordHash || account.user.passwordHash
        : account.user.passwordHash;
      const valid = await bcrypt.compare(password, hashToCheck);
      if (!valid) throw new UnauthorizedException('اسم المستخدم أو كلمة المرور غير صحيحة');
      if (account.user.isBanned) throw new UnauthorizedException('تم حظر هذا الحساب');

      if (account.isMachineLocked) {
        if (!account.lockedDeviceId && !account.lockedIp) {
          await this.prisma.roomAccount.update({
            where: { id: account.id },
            data: {
              lockedDeviceId: deviceId || undefined,
              lockedIp: ip || undefined,
            },
          });
        } else {
          const deviceOk = !account.lockedDeviceId || (deviceId && account.lockedDeviceId === deviceId);
          const ipOk = !account.lockedIp || (ip && account.lockedIp === ip);
          if (!deviceOk || !ipOk) {
            throw new UnauthorizedException('هذا الحساب مقفل على جهاز صاحبه والـ IP المسجل ولا يمكن الدخول به من هذا الجهاز');
          }
        }
      }

      const accessToken = this.jwtService.sign({ sub: account.user.id, username: account.user.username });
      const { passwordHash, ...safeUser } = account.user;
      return { ok: true, user: safeUser, rank: account.rank, accessToken };
    }

    return this.login({ username, password });
  }
}
