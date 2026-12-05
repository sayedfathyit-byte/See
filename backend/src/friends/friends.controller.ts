import { Controller, Get, Post, Delete, Param, Body, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FriendsService } from './friends.service';

@ApiTags('Friends')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('friends')
export class FriendsController {
  constructor(private friendsService: FriendsService) {}

  @Get()
  list(@Req() req: any) {
    return this.friendsService.listFriends(req.user.id);
  }

  @Get('status/:targetUserId')
  status(@Req() req: any, @Param('targetUserId') targetUserId: string) {
    return this.friendsService.getStatus(req.user.id, targetUserId);
  }

  @Post('request/:targetUserId')
  sendRequest(@Req() req: any, @Param('targetUserId') targetUserId: string) {
    return this.friendsService.sendRequest(req.user.id, targetUserId);
  }

  @Post('respond/:requestId')
  respond(
    @Req() req: any,
    @Param('requestId') requestId: string,
    @Body() body: { action: 'ACCEPT' | 'REJECT' },
  ) {
    return this.friendsService.respondRequest(req.user.id, requestId, body.action);
  }

  @Delete(':friendUserId')
  remove(@Req() req: any, @Param('friendUserId') friendUserId: string) {
    return this.friendsService.removeFriend(req.user.id, friendUserId);
  }
}
