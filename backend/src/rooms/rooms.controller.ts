import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RoomsService } from './rooms.service';
import { RoomReportsService } from './room-reports.service';

@ApiTags('Rooms')
@Controller('rooms')
export class RoomsController {
  constructor(
    private roomsService: RoomsService,
    private roomReportsService: RoomReportsService,
  ) {}

  @Get()
  findAll(@Query('zoneId') zoneId?: string, @Query('search') search?: string) {
    return this.roomsService.findAll(zoneId, search);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.roomsService.findOne(id);
  }

  @Get(':id/participants')
  getParticipants(@Param('id') id: string, @Query('limit') limit?: string) {
    return this.roomsService.getParticipants(id, limit ? parseInt(limit, 10) : 200);
  }

  @Get(':id/management/overview')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getOverview(@Param('id') id: string, @Req() req: any) {
    return this.roomsService.getManagementOverview(id, req.user.id);
  }

  @Get(':id/management/settings')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getSettings(@Param('id') id: string, @Req() req: any) {
    return this.roomsService.getManagementSettings(id, req.user.id);
  }

  @Put(':id/management/settings')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateSettings(@Param('id') id: string, @Req() req: any, @Body() body: any) {
    return this.roomsService.updateManagementSettings(id, req.user.id, body);
  }

  @Get(':id/management/accounts')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getAccounts(@Param('id') id: string, @Req() req: any) {
    return this.roomsService.getManagementAccounts(id, req.user.id);
  }

  @Post(':id/management/accounts/lookup')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  lookupAccount(@Param('id') id: string, @Req() req: any, @Body() body: { username: string }) {
    return this.roomsService.lookupManagementAccount(id, req.user.id, body.username);
  }

  @Post(':id/management/accounts')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  createAccount(@Param('id') id: string, @Req() req: any, @Body() body: any) {
    return this.roomsService.createManagementAccount(id, req.user.id, body);
  }

  @Put(':id/management/accounts/:accountId/rank')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateAccountRank(@Param('id') id: string, @Param('accountId') accountId: string, @Req() req: any, @Body() body: { rank: string }) {
    return this.roomsService.updateManagementAccountRank(id, req.user.id, accountId, body.rank);
  }

  @Put(':id/management/accounts/:accountId/password')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateAccountPassword(@Param('id') id: string, @Param('accountId') accountId: string, @Req() req: any, @Body() body: { password: string }) {
    return this.roomsService.updateManagementAccountPassword(id, req.user.id, accountId, body.password);
  }

  @Put(':id/management/accounts/:accountId/permissions')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateAccountPermissions(@Param('id') id: string, @Param('accountId') accountId: string, @Req() req: any, @Body() body: { permissions: string[] | null }) {
    return this.roomsService.updateManagementAccountPermissions(id, req.user.id, accountId, body.permissions);
  }

  @Put(':id/management/accounts/:accountId/machine-lock')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateAccountMachineLock(@Param('id') id: string, @Param('accountId') accountId: string, @Req() req: any, @Body() body: { isMachineLocked: boolean }) {
    return this.roomsService.updateManagementAccountMachineLock(id, req.user.id, accountId, body.isMachineLocked);
  }

  @Delete(':id/management/accounts/:accountId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  deleteAccount(@Param('id') id: string, @Param('accountId') accountId: string, @Req() req: any) {
    return this.roomsService.deleteManagementAccount(id, req.user.id, accountId);
  }

  @Get(':id/management/bans')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getBans(@Param('id') id: string, @Req() req: any) {
    return this.roomsService.getManagementBans(id, req.user.id);
  }

  @Post(':id/management/bans')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  createBan(@Param('id') id: string, @Req() req: any, @Body() body: any) {
    return this.roomsService.createManagementBan(id, req.user.id, body);
  }

  @Delete(':id/management/bans/:banId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  deleteBan(@Param('id') id: string, @Param('banId') banId: string, @Req() req: any) {
    return this.roomsService.deleteManagementBan(id, req.user.id, banId);
  }

  @Get(':id/management/audit-logs')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getAuditLogs(@Param('id') id: string, @Req() req: any) {
    return this.roomsService.getManagementAuditLogs(id, req.user.id);
  }

  @Post(':id/reports')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  createReport(@Param('id') id: string, @Req() req: any, @Body() body: any) {
    return this.roomReportsService.createReport(id, req.user.id, body);
  }

  @Get(':id/management/reports')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getReports(@Param('id') id: string, @Req() req: any) {
    return this.roomReportsService.getManagementReports(id, req.user.id);
  }

  @Put(':id/management/reports/:reportId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  resolveReport(
    @Param('id') id: string,
    @Param('reportId') reportId: string,
    @Req() req: any,
    @Body() body: { status: 'RESOLVED' | 'DISMISSED'; resolvedNote?: string },
  ) {
    return this.roomReportsService.resolveReport(id, reportId, req.user.id, body);
  }
}
