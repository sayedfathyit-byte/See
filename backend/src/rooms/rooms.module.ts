import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { RoomReportsService } from './room-reports.service';
import { RoomsController } from './rooms.controller';

@Module({
  providers: [RoomsService, RoomReportsService],
  controllers: [RoomsController],
  exports: [RoomsService, RoomReportsService],
})
export class RoomsModule {}
