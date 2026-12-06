import { Injectable } from '@nestjs/common';
import { RoomServiceClient, type ParticipantPermission } from 'livekit-server-sdk';

@Injectable()
export class VoiceService {
  private readonly apiKey = process.env.LIVEKIT_API_KEY;
  private readonly apiSecret = process.env.LIVEKIT_API_SECRET;
  private readonly serviceUrl = (process.env.LIVEKIT_URL || '').replace(/^ws:/, 'http:').replace(/^wss:/, 'https:');
  private readonly rooms = this.apiKey && this.apiSecret && this.serviceUrl
    ? new RoomServiceClient(this.serviceUrl, this.apiKey, this.apiSecret)
    : null;

  async setCanPublish(roomId: string, userId: string, canPublish: boolean) {
    return this.setPermissions(roomId, userId, canPublish, true);
  }

  async setPermissions(roomId: string, userId: string, canPublish: boolean, canSubscribe: boolean) {
    if (!this.rooms) return;
    const permission: ParticipantPermission = {
      canPublish,
      canPublishData: false,
      canPublishSources: [],
      canSubscribe,
      canUpdateMetadata: false,
      hidden: false,
      recorder: false,
    };
    try {
      await this.rooms.updateParticipant(roomId, userId, undefined, permission);
    } catch (error) {
      // Permission changes must fail closed; removing the participant revokes both tracks and subscriptions.
      await this.removeParticipant(roomId, userId);
      const message = String((error as Error)?.message || error).toLowerCase();
      if (!message.includes('not found') && !message.includes('notfound')) {
        console.error('Could not update LiveKit participant permissions; participant was disconnected', roomId, userId, error);
      }
    }
  }

  async removeParticipant(roomId: string, userId: string) {
    if (!this.rooms) return;
    try {
      await this.rooms.removeParticipant(roomId, userId);
    } catch (error) {
      const message = String((error as Error)?.message || error).toLowerCase();
      if (!message.includes('not found') && !message.includes('notfound')) {
        console.error('Could not disconnect LiveKit participant', roomId, userId, error);
      }
    }
  }

  async clearParticipants(roomIds: string[]) {
    if (!this.rooms || roomIds.length === 0) return;
    try {
      for (const roomId of roomIds) {
        try {
          const participants = await this.rooms.listParticipants(roomId);
          await Promise.all(participants.map((participant) => this.removeParticipant(roomId, participant.identity)));
        } catch (error) {
          const message = String((error as Error)?.message || error).toLowerCase();
          if (!message.includes('not found') && !message.includes('notfound')) {
            console.error('Could not clear old LiveKit room participants on startup', roomId, error);
          }
        }
      }
    } catch (error) {
      console.error('Could not clear old LiveKit sessions on startup', error);
    }
  }
}
