import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';

@ApiTags('Super Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('dashboard')
  getDashboard() {
    return this.adminService.getDashboard();
  }

  @Get('users')
  getUsers(@Query('search') search?: string, @Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.adminService.getUsers(search, limit ? parseInt(limit, 10) : 50, offset ? parseInt(offset, 10) : 0);
  }

  @Post('users')
  createUser(@Body() body: any) {
    return this.adminService.createUserWithProfile(body);
  }

  @Put('users/:id/badge')
  setUserBadge(@Param('id') id: string, @Body() body: { nameBadge: string }) {
    return this.adminService.setUserBadge(id, body.nameBadge);
  }

  @Put('users/:id/name')
  updateUserDisplayName(@Param('id') id: string, @Body() body: { displayName: string }) {
    return this.adminService.updateUserDisplayName(id, body.displayName);
  }

  @Delete('users/:id')
  deleteUser(@Param('id') id: string, @Req() req: any) {
    return this.adminService.deleteUser(id, req.user?.id);
  }

  @Put('users/:id/ban')
  banUser(@Param('id') id: string) {
    return this.adminService.setUserBan(id, true);
  }

  @Put('users/:id/unban')
  unbanUser(@Param('id') id: string) {
    return this.adminService.setUserBan(id, false);
  }

  @Put('users/:id/password')
  resetUserPassword(@Param('id') id: string, @Body() body: { password: string }) {
    return this.adminService.resetUserPassword(id, body.password);
  }

  @Get('rooms')
  getRooms() {
    return this.adminService.getRooms();
  }

  @Post('rooms')
  createRoom(@Body() body: any) {
    return this.adminService.createRoom(body);
  }

  @Put('rooms/:id')
  updateRoom(@Param('id') id: string, @Body() body: any) {
    return this.adminService.updateRoom(id, body);
  }

  @Delete('rooms/:id')
  deleteRoom(@Param('id') id: string) {
    return this.adminService.deleteRoom(id);
  }

  @Get('rooms/:roomId/accounts')
  getRoomAccounts(@Param('roomId') roomId: string) {
    return this.adminService.getRoomAccounts(roomId);
  }

  @Post('rooms/:roomId/accounts')
  addRoomAccount(@Param('roomId') roomId: string, @Body() body: any) {
    return this.adminService.addRoomAccount(roomId, body);
  }

  @Put('rooms/accounts/:accountId')
  updateRoomAccount(@Param('accountId') accountId: string, @Body() body: any) {
    return this.adminService.updateRoomAccount(accountId, body);
  }

  @Delete('rooms/accounts/:accountId')
  deleteRoomAccount(@Param('accountId') accountId: string) {
    return this.adminService.deleteRoomAccount(accountId);
  }

  @Get('zones')
  getZones() {
    return this.adminService.getZones();
  }

  @Post('zones')
  createZone(@Body() body: any) {
    return this.adminService.createZone(body);
  }

  @Put('zones/:id')
  updateZone(@Param('id') id: string, @Body() body: any) {
    return this.adminService.updateZone(id, body);
  }

  @Delete('zones/:id')
  deleteZone(@Param('id') id: string) {
    return this.adminService.deleteZone(id);
  }

  @Get('reports')
  getReports(@Query('status') status?: string) {
    return this.adminService.getReports(status);
  }

  @Put('reports/:id')
  resolveReport(@Param('id') id: string, @Req() req: any, @Body() body: any) {
    return this.adminService.resolveReport(id, req.user.id, body);
  }
}
