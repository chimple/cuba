package org.chimple.bahama;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "OfflineContent")
public class OfflineContentPlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void extractLesson(PluginCall call) {
        String bundleId = call.getString("bundleId");
        if (bundleId == null || bundleId.trim().isEmpty()) {
            call.reject("bundleId is required");
            return;
        }
        executor.execute(() -> {
            try {
                JSObject result = new JSObject();
                result.put("extracted", OfflineContentImporter.extractLesson(getContext(), bundleId));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Unable to extract offline lesson", error);
            }
        });
    }

    /**
     * Returns curriculum/PAL metadata saved next to imported OBB files.
     * The web layer performs the SQLite upsert using the app's normal database
     * service; native code only exposes the small JSON sidecars.
     */
    @PluginMethod
    public void getImportedMetadata(PluginCall call) {
        executor.execute(() -> {
            try {
                File root = getContext().getExternalFilesDir(null);
                if (root == null) root = getContext().getFilesDir();
                JSONArray files = new JSONArray();
                File[] candidates = root.listFiles((directory, name) ->
                        name.startsWith("offline-content-") && name.endsWith("-curriculum.json"));
                if (candidates != null) {
                    for (File candidate : candidates) {
                        if (!candidate.isFile()) continue;
                        String text;
                        try (FileInputStream input = new FileInputStream(candidate);
                             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                            byte[] buffer = new byte[8192];
                            int count;
                            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                            text = output.toString(StandardCharsets.UTF_8.name());
                        }
                        JSONObject item = new JSONObject();
                        item.put("name", candidate.getName());
                        item.put("modified", candidate.lastModified());
                        item.put("size", candidate.length());
                        item.put("metadata", new JSONObject(text));
                        files.put(item);
                    }
                }
                JSObject result = new JSObject();
                result.put("files", files);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Unable to read imported offline metadata", error);
            }
        });
    }
}
