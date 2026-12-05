import { Injectable, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';
import { RoomsService } from './rooms.service';

@Injectable()
export class RoomReportsService {
  constructor(
    private prisma: PrismaService,
    private roomsService: RoomsService,
  ) {}

  async createReport(
    roomId: string,
    reporterId: string,
    data: {
      reportedUserId: string;
      reportedName?: string;
      sourceType?: 'PUBLIC' | 'PRIVATE' | 'PROFILE';
      messageText: string;
      contextMessages?: Array<{ senderName: string; text: string; createdAt?: string }>;
      reason: string;
      details?: string;
    },
  ) {
    if (!data.reportedUserId || !data.messageText?.trim() || !data.reason) {
      throw new BadRequestException('بيانات البلاغ غير مكتملة');
    }
    if (reporterId === data.reportedUserId) {
      throw new BadRequestException('لا يمكنك الإبلاغ عن نفسك');
    }
    const participant = await this.prisma.roomParticipant.findUnique({
      where: { roomId_userId: { roomId, userId: reporterId } },
    });
    if (!participant) {
      throw new ForbiddenException('يجب أن تكون داخل الغرفة لإرسال بلاغ');
    }

    const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
    const recentCount = await this.prisma.roomReport.count({
      where: { roomId, reporterId, createdAt: { gte: oneMinuteAgo } },
    });
    if (recentCount >= 3) {
      throw new BadRequestException('لقد أرسلت بلاغات كثيرة في وقت قصير، انتظر قليلاً');
    }

    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const dup = await this.prisma.roomReport.findFirst({
      where: {
        roomId,
        reporterId,
        reportedUserId: data.reportedUserId,
        messageText: data.messageText.trim(),
        createdAt: { gte: fiveMinutesAgo },
      },
    });
    if (dup) {
      throw new BadRequestException('تم إرسال بلاغ مسبقاً على نفس هذه الرسالة');
    }

    const reportedUser = await this.prisma.user.findUnique({
      where: { id: data.reportedUserId },
      select: { id: true, displayName: true },
    });
    if (!reportedUser) throw new NotFoundException('العضو المبلّغ عنه غير موجود');

    const safeContext = Array.isArray(data.contextMessages)
      ? data.contextMessages.slice(-5).map((m) => ({
          senderName: String(m.senderName || '').slice(0, 60),
          text: String(m.text || '').slice(0, 400),
          createdAt: m.createdAt || undefined,
        }))
      : [];

    const report = await this.prisma.roomReport.create({
      data: {
        roomId,
        reporterId,
        reportedUserId: data.reportedUserId,
        reportedName: data.reportedName?.trim() || reportedUser.displayName,
        sourceType: data.sourceType || 'PUBLIC',
        messageText: data.messageText.trim().slice(0, 1000),
        contextJson: safeContext.length ? JSON.stringify(safeContext) : null,
        reason: String(data.reason).slice(0, 40),
        details: data.details?.trim()?.slice(0, 500) || null,
      },
      include: {
        reporter: { select: { id: true, displayName: true, username: true } },
        reportedUser: { select: { id: true, displayName: true, username: true } },
      },
    });

    await ChatGateway.emitToRoomMods(roomId, 'NewRoomReport', {
      id: report.id,
      roomId,
      reason: report.reason,
      reporterName: report.reporter.displayName,
      reportedName: report.reportedName,
      createdAt: report.createdAt,
    });

    return { ok: true, report };
  }

  async getManagementReports(roomId: string, userId: string) {
    await this.roomsService.checkRoomManagementAccess(roomId, userId);
    const list = await this.prisma.roomReport.findMany({
      where: { roomId },
      include: {
        reporter: { select: { id: true, displayName: true, username: true } },
        reportedUser: { select: { id: true, displayName: true, username: true } },
        resolvedBy: { select: { id: true, displayName: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 100,
    });
    return list.map((r) => ({
      ...r,
      context: r.contextJson ? (() => { try { return JSON.parse(r.contextJson); } catch { return []; } })() : [],
    }));
  }

  async resolveReport(
    roomId: string,
    reportId: string,
    userId: string,
    body: { status: 'RESOLVED' | 'DISMISSED'; resolvedNote?: string },
  ) {
    await this.roomsService.checkRoomManagementAccess(roomId, userId);
    const existing = await this.prisma.roomReport.findFirst({ where: { id: reportId, roomId } });
    if (!existing) throw new NotFoundException('البلاغ غير موجود');
    const status = body.status === 'DISMISSED' ? 'DISMISSED' : 'RESOLVED';
    const updated = await this.prisma.roomReport.update({
      where: { id: reportId },
      data: {
        status,
        resolvedById: userId,
        resolvedNote: body.resolvedNote?.trim() || null,
        resolvedAt: new Date(),
      },
    });
    await this.prisma.roomAuditLog.create({
      data: {
        roomId,
        actorId: userId,
        targetId: existing.reportedUserId,
        action: status === 'RESOLVED' ? 'RESOLVE_REPORT' : 'DISMISS_REPORT',
        details: JSON.stringify({ reportId, reason: existing.reason }),
      },
    });
    return { ok: true, report: updated };
  }
}
