package com.seechat.app;

import android.os.Bundle;
import android.media.AudioManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SeeAudioPlugin.class);
        registerPlugin(SeeRoomKeepAlivePlugin.class);
        registerPlugin(SeeAppPermissionsPlugin.class);
        registerPlugin(SeeSavedAccountsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
    }
}
