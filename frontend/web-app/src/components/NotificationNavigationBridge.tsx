import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export function NotificationNavigationBridge() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let removeListener: (() => void) | undefined;
    void LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
      const roomId = action.notification.extra?.roomId;
      if (typeof roomId !== 'string') return;
      const target = `/rooms/${encodeURIComponent(roomId)}`;
      if (location.pathname !== target) navigate(target);
      else window.dispatchEvent(new CustomEvent('seechat:notification-opened', { detail: { roomId } }));
    }).then((handle) => { removeListener = () => { void handle.remove(); }; });
    return () => removeListener?.();
  }, [navigate, location.pathname]);

  return null;
}
