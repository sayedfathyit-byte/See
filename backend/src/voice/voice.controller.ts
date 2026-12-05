import { Controller, Get, Param, UseGuards, Req } from '@nestjs/common';
import { AccessToken } from 'livekit-server-sdk';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('rooms/:id/voice')
export class VoiceController {
  @Get('token')
  @UseGuards(JwtAuthGuard)
  async getToken(@Param('id') roomId: string, @Req() req: any) {
    const apiKey = process.env.LIVEKIT_API_KEY || 'devkey';
    const apiSecret = process.env.LIVEKIT_API_SECRET || 'secret';
    const url = process.env.LIVEKIT_URL || 'ws://localhost:7880';

    const at = new AccessToken(apiKey, apiSecret, {
      identity: req.user.id,
      name: req.user.displayName || req.user.username,
    });
    at.addGrant({
      roomJoin: true,
      room: roomId,
      canPublish: true,
      canSubscribe: true,
    });

    return {
      url,
      token: at.toJwt(),
    };
  }
}
