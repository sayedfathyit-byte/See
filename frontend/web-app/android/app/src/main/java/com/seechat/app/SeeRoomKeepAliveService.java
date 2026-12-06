package com.seechat.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

public class SeeRoomKeepAliveService extends Service {
    static final String EXTRA_VOICE_ACTIVE = "voiceActive";
    static final String EXTRA_MICROPHONE_ACTIVE = "microphoneActive";

    private static final String CHANNEL_ID = "seechat_active_room";
    private static final int NOTIFICATION_ID = 7351;

    private PowerManager.WakeLock wakeLock;
    private boolean voiceActive;
    private boolean microphoneActive;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelf(startId);
            return START_NOT_STICKY;
        }

        voiceActive = intent.getBooleanExtra(EXTRA_VOICE_ACTIVE, false);
        microphoneActive = intent.getBooleanExtra(EXTRA_MICROPHONE_ACTIVE, false);
        startAsForeground();
        acquireCpuWakeLock();
        return START_NOT_STICKY;
    }

    private void startAsForeground() {
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, getForegroundServiceTypes());
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private int getForegroundServiceTypes() {
        int types = Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
            ? ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING
            : ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC;
        if (voiceActive) types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
        if (microphoneActive && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
        }
        return types;
    }

    private Notification buildNotification() {
        String message;
        if (microphoneActive) {
            message = "الغرفة والمايك يعملان في الخلفية";
        } else if (voiceActive) {
            message = "صوت الغرفة يعمل في الخلفية";
        } else {
            message = "اتصال الغرفة مستمر في الخلفية";
        }

        Intent openAppIntent = new Intent(this, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openApp = PendingIntent.getActivity(
            this,
            0,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(getApplicationInfo().icon)
            .setContentTitle("SEEChat — داخل الغرفة")
            .setContentText(message)
            .setContentIntent(openApp)
            .setCategory(Notification.CATEGORY_SERVICE)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "اتصال الغرفة النشط",
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("يبقي اتصال SEEChat والصوت نشطين عند استخدام تطبيق آخر");
        channel.setSound(null, null);
        channel.enableVibration(false);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    private void acquireCpuWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) return;
        PowerManager manager = getSystemService(PowerManager.class);
        if (manager == null) return;
        wakeLock = manager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, getPackageName() + ":RoomConnection");
        wakeLock.setReferenceCounted(false);
        wakeLock.acquire();
    }

    @Override
    public void onDestroy() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        wakeLock = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
