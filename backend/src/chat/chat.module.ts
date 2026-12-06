import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { MicQueueService } from './mic-queue.service';
import { GiftsModule } from '../gifts/gifts.module';
import { VoiceModule } from '../voice/voice.module';

@Module({
  imports: [
    JwtModule.register({
      secret: (() => {
        if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET environment variable is required');
        return process.env.JWT_SECRET;
      })(),
    }),
    GiftsModule,
    VoiceModule,
  ],
  providers: [ChatService, MicQueueService, ChatGateway],
  exports: [ChatService],
})
export class ChatModule {}
