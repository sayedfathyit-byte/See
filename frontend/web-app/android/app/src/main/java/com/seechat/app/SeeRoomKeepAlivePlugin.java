package com.seechat.app;

import android.content.Intent;
import android.os.Build;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SeeRoomKeepAlive")
public class SeeRoomKeepAlivePlugin extends Plugin {
    @PluginMethod
    public void setActive(PluginCall call) {
        boolean active = call.getBoolean("active", false);
        Intent serviceIntent = new Intent(getContext(), SeeRoomKeepAliveService.class);

        if (!active) {
            getContext().stopService(serviceIntent);
            call.resolve();
            return;
        }

        serviceIntent.putExtra(SeeRoomKeepAliveService.EXTRA_VOICE_ACTIVE, call.getBoolean("voiceActive", false));
        serviceIntent.putExtra(SeeRoomKeepAliveService.EXTRA_MICROPHONE_ACTIVE, call.getBoolean("microphoneActive", false));
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getContext().startForegroundService(serviceIntent);
            } else {
                getContext().startService(serviceIntent);
            }
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("تعذر إبقاء اتصال الغرفة في الخلفية", error);
        }
    }
}
