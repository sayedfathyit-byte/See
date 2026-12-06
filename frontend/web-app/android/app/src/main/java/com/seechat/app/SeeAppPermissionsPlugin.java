package com.seechat.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SeeAppPermissions")
public class SeeAppPermissionsPlugin extends Plugin {
    @PluginMethod
    public void getBatteryStatus(PluginCall call) {
        call.resolve(batteryStatus());
    }

    @PluginMethod
    public void requestBatteryOptimizationExemption(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            call.resolve(batteryStatus());
            return;
        }

        PowerManager powerManager = (PowerManager) getContext().getSystemService(getContext().POWER_SERVICE);
        if (powerManager != null && powerManager.isIgnoringBatteryOptimizations(getContext().getPackageName())) {
            call.resolve(batteryStatus());
            return;
        }

        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            startActivityForResult(call, intent, "batterySettingsResult");
        } catch (RuntimeException error) {
            call.reject("تعذر فتح طلب استثناء تحسين البطارية", error);
        }
    }

    @ActivityCallback
    private void batterySettingsResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        call.resolve(batteryStatus());
    }

    private JSObject batteryStatus() {
        JSObject result = new JSObject();
        boolean supported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M;
        boolean exempt = true;
        if (supported) {
            PowerManager powerManager = (PowerManager) getContext().getSystemService(getContext().POWER_SERVICE);
            exempt = powerManager != null && powerManager.isIgnoringBatteryOptimizations(getContext().getPackageName());
        }
        result.put("supported", supported);
        result.put("exempt", exempt);
        return result;
    }
}
