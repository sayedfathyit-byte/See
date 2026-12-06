import { Capacitor, registerPlugin } from '@capacitor/core';

interface SeeAudioPlugin {
  setSpeakerphone(options: { enabled: boolean }): Promise<{ enabled: boolean }>;
}

const SeeAudio = registerPlugin<SeeAudioPlugin>('SeeAudio');

export async function setSpeakerphoneRoute(enabled: boolean) {
  if (Capacitor.getPlatform() !== 'android') return;
  return SeeAudio.setSpeakerphone({ enabled });
}
