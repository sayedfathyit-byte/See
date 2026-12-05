import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  getMe(@Req() req: any) {
    return this.usersService.getProfile(req.user.id);
  }

  @Put('me')
  updateMe(@Req() req: any, @Body() body: any) {
    return this.usersService.updateProfile(req.user.id, body);
  }

  @Put('me/profile')
  updateRoyalProfile(@Req() req: any, @Body() body: any) {
    return this.usersService.updateProfile(req.user.id, body);
  }

  @Put('me/settings')
  updateSettings(@Req() req: any, @Body() body: { showOnlineRoomToFriends?: boolean; acceptPrivateMessages?: boolean }) {
    return this.usersService.updateSettings(req.user.id, body);
  }

  @Get(':id/profile')
  getPublicProfile(@Param('id') id: string) {
    return this.usersService.getPublicProfile(id);
  }

  @Get(':id/file-profile')
  getFileProfile(@Param('id') id: string, @Req() req: any, @Query('roomId') roomId?: string) {
    return this.usersService.getFileProfile(id, req.user.id, roomId);
  }

  @Post(':id/file-posts')
  createFilePost(@Param('id') id: string, @Req() req: any, @Body() body: { text: string }) {
    return this.usersService.createFilePost(id, req.user.id, body.text);
  }

  @Delete('file-posts/:postId')
  deleteFilePost(@Param('postId') postId: string, @Req() req: any) {
    return this.usersService.deleteFilePost(postId, req.user.id);
  }

  @Post('file-posts/:postId/like')
  togglePostLike(@Param('postId') postId: string, @Req() req: any) {
    return this.usersService.togglePostLike(postId, req.user.id);
  }

  @Post('file-posts/:postId/comments')
  createPostComment(@Param('postId') postId: string, @Req() req: any, @Body() body: { text: string }) {
    return this.usersService.createPostComment(postId, req.user.id, body.text);
  }

  @Delete('file-comments/:commentId')
  deletePostComment(@Param('commentId') commentId: string, @Req() req: any) {
    return this.usersService.deletePostComment(commentId, req.user.id);
  }

  @Post('me/photos')
  addFilePhoto(@Req() req: any, @Body() body: { url: string; caption?: string }) {
    return this.usersService.addFilePhoto(req.user.id, body.url, body.caption);
  }

  @Delete('me/photos/:photoId')
  deleteFilePhoto(@Param('photoId') photoId: string, @Req() req: any) {
    return this.usersService.deleteFilePhoto(photoId, req.user.id);
  }

  @Put('me/avatar')
  updateAvatar(@Req() req: any, @Body() body: { avatarUrl?: string; avatarIndex?: number }) {
    return this.usersService.updateAvatar(req.user.id, body);
  }

  @Put('me/password')
  changePassword(@Req() req: any, @Body() body: { currentPassword: string; newPassword: string }) {
    return this.usersService.changePassword(req.user.id, body.currentPassword, body.newPassword);
  }
}
