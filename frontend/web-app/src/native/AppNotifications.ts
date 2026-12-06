import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

interface SeeAppPermissionsPlugin {
  getBatteryStatus(): Promise<{ exempt: boolean; supported: boolean }>;
  requestBatteryOptimizationExemption(): Promise<{ exempt: boolean; supported: boolean }>;
}

export const SeeAppPermissions = registerPlugin<SeeAppPermissionsPlugin>('SeeAppPermissions');
const CHANNEL_ID = 'seechat-room-messages';
let channelReady: Promise<void> | null = null;

export function isNativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function ensureNotificationChannel() {
  if (!isNativeAndroid()) return;
  if (!channelReady) {
    channelReady = LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'رسائل وتنبيهات SEEChat',
      description: 'تنبيهات الرسائل والإشارات أثناء وجودك في الغرف',
      importance: 5,
      visibility: 1,
      vibration: true,
    }).then(() => undefined).catch((error) => {
      channelReady = null;
      throw error;
    });
  }
  await channelReady;
}

export async function requestNotificationPermission() {
  if (!isNativeAndroid()) return false;
  await ensureNotificationChannel();
  let permissions = await LocalNotifications.checkPermissions();
  if (permissions.display !== 'granted') permissions = await LocalNotifications.requestPermissions();
  return permissions.display === 'granted';
}

export async function showChatNotification(title: string, body: string, roomId: string) {
  if (!isNativeAndroid() || document.visibilityState === 'visible') return;
  try {
    const permissions = await LocalNotifications.checkPermissions();
    if (permissions.display !== 'granted') return;
    await ensureNotificationChannel();
    const id = Math.floor(Date.now() % 2_000_000_000);
    await LocalNotifications.schedule({
      notifications: [{
        id,
        title,
        body,
        channelId: CHANNEL_ID,
        schedule: { at: new Date(Date.now() + 150) },
        extra: { roomId },
        ongoing: false,
        smallIcon: 'ic_stat_seechat',
      }],
    });
  } catch (error) {
    console.warn('[SEEChat] Could not display a background notification', error);
  }
}
