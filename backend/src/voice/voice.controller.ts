import { Controller, Get, Param, UseGuards, Req, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { AccessToken } from 'livekit-server-sdk';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@Controller('rooms/:id/voice')
export class VoiceController {
  constructor(private prisma: PrismaService) {}

  @Get('token')
  @UseGuards(JwtAuthGuard)
  async getToken(@Param('id') roomId: string, @Req() req: any) {
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const url = process.env.LIVEKIT_URL;
    if (!apiKey || !apiSecret || !url) throw new ServiceUnavailableException('خدمة الصوت غير مهيأة');

    const participant = await this.prisma.roomParticipant.findUnique({
      where: { roomId_userId: { roomId, userId: req.user.id } },
      select: { hasMic: true, isMuted: true, micExpiresAt: true },
    });
    if (!participant) throw new NotFoundException('يجب دخول الغرفة قبل الاتصال بالصوت');
    const restrictions = await this.prisma.roomRestriction.findMany({
      where: { roomId, userId: req.user.id },
      select: { type: true },
    });
    const restrictionTypes = new Set(restrictions.map(({ type }) => type));
    const canPublish = participant.hasMic
      && !participant.isMuted
      && !restrictionTypes.has('MIC')
      && (!participant.micExpiresAt || participant.micExpiresAt > new Date());

    const at = new AccessToken(apiKey, apiSecret, {
      identity: req.user.id,
      name: req.user.displayName || req.user.username,
      ttl: 300,
    });
    at.addGrant({
      roomJoin: true,
      room: roomId,
      canPublish,
      canSubscribe: !restrictionTypes.has('LISTEN'),
      canPublishData: false,
      canUpdateOwnMetadata: false,
    });

    return {
      url,
      token: await at.toJwt(),
    };
  }
}
