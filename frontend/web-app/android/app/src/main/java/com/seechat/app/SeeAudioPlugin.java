package com.seechat.app;

import android.content.Context;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.List;

@CapacitorPlugin(name = "SeeAudio")
public class SeeAudioPlugin extends Plugin {
    private int previousAudioMode = AudioManager.MODE_NORMAL;
    private boolean hasSavedAudioMode = false;

    @PluginMethod
    public void setSpeakerphone(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", true);
        AudioManager audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (audioManager == null) {
            call.reject("تعذر الوصول إلى إعدادات الصوت في الجهاز");
            return;
        }

        if (enabled) {
            if (!hasSavedAudioMode) {
                previousAudioMode = audioManager.getMode();
                hasSavedAudioMode = true;
            }
            audioManager.setMode(AudioManager.MODE_IN_COMMUNICATION);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                AudioDeviceInfo speaker = findBuiltInSpeaker(audioManager);
                if (speaker == null || !audioManager.setCommunicationDevice(speaker)) {
                    restoreAudioMode(audioManager);
                    call.reject("مكبر صوت الهاتف غير متاح حاليًا");
                    return;
                }
            } else {
                audioManager.setSpeakerphoneOn(true);
            }
        } else {
            if (hasSavedAudioMode) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    audioManager.clearCommunicationDevice();
                } else {
                    audioManager.setSpeakerphoneOn(false);
                }
                restoreAudioMode(audioManager);
            }
        }

        JSObject result = new JSObject();
        result.put("enabled", enabled);
        call.resolve(result);
    }

    private AudioDeviceInfo findBuiltInSpeaker(AudioManager audioManager) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null;
        List<AudioDeviceInfo> devices = audioManager.getAvailableCommunicationDevices();
        for (AudioDeviceInfo device : devices) {
            if (device.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) return device;
        }
        return null;
    }

    private void restoreAudioMode(AudioManager audioManager) {
        if (hasSavedAudioMode) {
            audioManager.setMode(previousAudioMode);
            hasSavedAudioMode = false;
        }
    }
}
