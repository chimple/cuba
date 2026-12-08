package org.chimple.bahama.offlineinstaller;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import android.content.ClipData;

public class MainActivity extends Activity {
    private static final String TAG = "OfflineInstaller";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (getPackageManager().getLaunchIntentForPackage("org.chimple.bahama") == null) {
            Toast.makeText(this, "Please install Chimple first", Toast.LENGTH_LONG).show();
            return;
        }
        new Thread(this::sendContent, "offline-installer").start();
    }
    private void sendContent() {
        try {
            File target = new File(getCacheDir(), "offline-content.obb");
            try (InputStream input = getAssets().open("offline-content.obb"); FileOutputStream output = new FileOutputStream(target)) {
                byte[] buffer = new byte[8192]; int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", target);
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType("application/octet-stream");
            intent.putExtra(Intent.EXTRA_STREAM, uri);
            intent.setClipData(ClipData.newRawUri("offline-content", uri));
            intent.setPackage("org.chimple.bahama");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            Log.i(TAG, "Prepared offline OBB for Chimple: " + target.length() + " bytes");
            runOnUiThread(() -> {
                try {
                    Toast.makeText(this, "Sending offline lessons to Chimple", Toast.LENGTH_LONG).show();
                    startActivity(intent);
                } catch (Exception error) {
                    Log.e(TAG, "Unable to send offline content to Chimple", error);
                    Toast.makeText(this, "Unable to send offline content: " + error.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        } catch (Exception error) {
            Log.e(TAG, "Unable to prepare offline content", error);
            runOnUiThread(() -> Toast.makeText(this, "Unable to prepare offline content: " + error.getMessage(), Toast.LENGTH_LONG).show());
        }
    }
}
