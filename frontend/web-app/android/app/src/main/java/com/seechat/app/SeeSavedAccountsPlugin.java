package com.seechat.app;

import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "SeeSavedAccounts")
public class SeeSavedAccountsPlugin extends Plugin {
    private static final String KEY_ALIAS = "seechat_saved_accounts_v1";
    private static final String PREFS = "seechat_private_vault";
    private static final String PAYLOAD = "encrypted_accounts";

    @PluginMethod
    public void load(PluginCall call) {
        try {
            SharedPreferences preferences = getContext().getSharedPreferences(PREFS, 0);
            String encrypted = preferences.getString(PAYLOAD, null);
            JSObject result = new JSObject();
            result.put("payload", encrypted == null ? "[]" : decrypt(encrypted));
            call.resolve(result);
        } catch (Exception error) {
            call.reject("تعذر فك تشفير الحسابات المحفوظة", error);
        }
    }

    @PluginMethod
    public void save(PluginCall call) {
        String payload = call.getString("payload");
        if (payload == null || payload.length() > 100000) {
            call.reject("بيانات الحسابات غير صالحة");
            return;
        }
        try {
            String encrypted = encrypt(payload);
            boolean saved = getContext().getSharedPreferences(PREFS, 0)
                .edit().putString(PAYLOAD, encrypted).commit();
            if (!saved) throw new IllegalStateException("تعذر حفظ البيانات المشفرة");
            call.resolve();
        } catch (Exception error) {
            call.reject("تعذر حفظ الحسابات بشكل آمن", error);
        }
    }

    private String encrypt(String value) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, getSecretKey());
        byte[] iv = cipher.getIV();
        byte[] ciphertext = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        byte[] combined = Arrays.copyOf(iv, iv.length + ciphertext.length);
        System.arraycopy(ciphertext, 0, combined, iv.length, ciphertext.length);
        return Base64.encodeToString(combined, Base64.NO_WRAP);
    }

    private String decrypt(String value) throws Exception {
        byte[] combined = Base64.decode(value, Base64.DEFAULT);
        if (combined.length <= 12) throw new IllegalArgumentException("بيانات التشفير غير مكتملة");
        byte[] iv = Arrays.copyOfRange(combined, 0, 12);
        byte[] ciphertext = Arrays.copyOfRange(combined, 12, combined.length);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, getSecretKey(), new GCMParameterSpec(128, iv));
        return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
    }

    private SecretKey getSecretKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) throw new IllegalStateException("Android Keystore يتطلب Android 6 أو أحدث");
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build());
        return generator.generateKey();
    }
}
