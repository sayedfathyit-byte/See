import { Controller, Post, Get, Body, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService, private prisma: PrismaService) {}

  @Post('login')
  login(@Body() body: { username: string; password: string }) {
    return this.authService.login(body);
  }

  @Post('register')
  register(@Body() body: { username: string; password: string; displayName?: string; email?: string; countryCode?: string }) {
    return this.authService.register(body);
  }

  @Post('guest')
  guest(@Body() body: { nickname: string }) {
    return this.authService.guestLogin(body.nickname);
  }

  @Post('room-login')
  roomLogin(@Body() body: { roomId: string; username: string; password: string; deviceId?: string }, @Req() req: any) {
    const forwarded = req.headers?.['x-forwarded-for'];
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.ip || req.socket?.remoteAddress || '';
    const ip = String(rawIp).replace(/^::ffff:/, '');
    const deviceId = String(req.headers?.['x-device-id'] || body.deviceId || '').trim();
    return this.authService.roomLogin(body.roomId, body.username, body.password, ip, deviceId);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: any) {
    return this.prisma.user.findUnique({
      where: { id: req.user.id },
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
}
