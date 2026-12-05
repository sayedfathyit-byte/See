import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { RoomsModule } from './rooms/rooms.module';
import { ChatModule } from './chat/chat.module';
import { ZonesModule } from './zones/zones.module';
import { AdminModule } from './admin/admin.module';
import { GiftsModule } from './gifts/gifts.module';
import { VoiceModule } from './voice/voice.module';
import { UploadsModule } from './uploads/uploads.module';
import { FriendsModule } from './friends/friends.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    PrismaModule,
    AuthModule,
    UsersModule,
    RoomsModule,
    ChatModule,
    ZonesModule,
    AdminModule,
    VoiceModule,
    GiftsModule,
    UploadsModule,
    FriendsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
