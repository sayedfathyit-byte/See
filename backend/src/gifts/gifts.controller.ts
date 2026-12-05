import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Req, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../admin/admin.guard';
import { GiftsService } from './gifts.service';

@ApiTags('Gifts')
@Controller('gifts')
export class GiftsController {
  constructor(private gifts: GiftsService) {}

  @Get()
  catalog() { return this.gifts.getCatalog(); }

  @Get('balance')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  balance(@Req() req: any) { return this.gifts.getBalance(req.user.id); }

  @Post('send')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  send(@Req() req: any, @Body() body: { receiverId: string; roomId: string; giftId: string; quantity?: number; note?: string }) {
    return this.gifts.sendGift(req.user.id, body.receiverId, body.roomId, body.giftId, body.quantity ?? 1, body.note);
  }

  @Post('transfer')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  transfer(@Req() req: any, @Body() body: { roomId: string; receiverId: string; amount: number; note?: string }) {
    return this.gifts.transferCoinsToRoomMod(req.user.id, body.roomId, body.receiverId, body.amount, body.note);
  }

  @Get('history')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  history(@Req() req: any, @Query('type') type?: 'sent' | 'received') {
    return this.gifts.getHistory(req.user.id, type);
  }

  @Get('leaderboard')
  leaderboard(@Query('roomId') roomId?: string) { return this.gifts.getLeaderboard(roomId); }

  // Admin
  @Get('admin/all')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, AdminGuard)
  all() { return this.gifts.getAllGifts(); }

  @Post('admin')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, AdminGuard)
  create(@Body() body: any) { return this.gifts.createGift(body); }

  @Put('admin/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, AdminGuard)
  update(@Param('id') id: string, @Body() body: any) { return this.gifts.updateGift(id, body); }

  @Delete('admin/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, AdminGuard)
  remove(@Param('id') id: string, @Query('permanent') permanent?: string) {
    return this.gifts.deleteGift(id, permanent === 'true');
  }

  @Post('admin/topup')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, AdminGuard)
  topup(@Body() body: { userId: string; amount: number; note?: string }) {
    return this.gifts.topupBalance(body.userId, body.amount, body.note);
  }
}
