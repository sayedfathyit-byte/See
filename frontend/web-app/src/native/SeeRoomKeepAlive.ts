import { Capacitor, registerPlugin } from '@capacitor/core';

interface SeeRoomKeepAlivePlugin {
  setActive(options: {
    active: boolean;
    voiceActive?: boolean;
    microphoneActive?: boolean;
  }): Promise<void>;
}

const SeeRoomKeepAlive = registerPlugin<SeeRoomKeepAlivePlugin>('SeeRoomKeepAlive');

export async function setRoomKeepAlive(options: {
  active: boolean;
  voiceActive?: boolean;
  microphoneActive?: boolean;
}) {
  if (Capacitor.getPlatform() !== 'android') return;
  try {
    await SeeRoomKeepAlive.setActive(options);
  } catch (error) {
    console.warn('[SEEChat] Android room keep-alive could not be updated', error);
  }
}
