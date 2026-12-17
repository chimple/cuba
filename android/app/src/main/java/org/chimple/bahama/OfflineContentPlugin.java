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

    @Override
    public void load() {
        super.load();
        OfflineContentImporter.setImportCompletedListener(() -> {
            JSObject result = new JSObject();
            result.put("success", true);
            notifyListeners("offlineImportCompleted", result);
        });
        OfflineContentImporter.setImportProgressListener(new OfflineContentImporter.ImportProgressListener() {
            @Override
            public void onProgress(int percent, String stage) {
                JSObject result = new JSObject();
                result.put("percent", percent);
                result.put("stage", stage);
                notifyListeners("offlineImportProgress", result);
            }

            @Override
            public void onFailed(String message) {
                JSObject result = new JSObject();
                result.put("message", message);
                notifyListeners("offlineImportFailed", result);
            }
        });
    }

    @PluginMethod
    public void getImportStatus(PluginCall call) {
        JSObject result = new JSObject();
        result.put("active", OfflineContentImporter.isImportActive());
        result.put("completed", OfflineContentImporter.wasImportCompleted());
        result.put("failed", OfflineContentImporter.getImportFailure() != null);
        result.put("message", OfflineContentImporter.getImportFailure());
        result.put("percent", OfflineContentImporter.getImportPercent());
        result.put("stage", OfflineContentImporter.getImportStage());
        call.resolve(result);
    }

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

    @PluginMethod
    public void getImportedLessonIds(PluginCall call) {
        executor.execute(() -> {
            try {
                File root = getContext().getExternalFilesDir(null);
                if (root == null) root = getContext().getFilesDir();
                JSONArray lessonIds = new JSONArray();
                File[] manifests = root.listFiles((directory, name) ->
                        name.startsWith("offline-content-") && name.endsWith("-manifest.json"));
                if (manifests != null) {
                    for (File manifest : manifests) {
                        if (!manifest.isFile()) continue;
                        String text;
                        try (FileInputStream input = new FileInputStream(manifest);
                             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                            byte[] buffer = new byte[8192];
                            int count;
                            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                            text = output.toString(StandardCharsets.UTF_8.name());
                        }
                        JSONArray lessons = new JSONObject(text).optJSONArray("lessons");
                        if (lessons == null) continue;
                        for (int i = 0; i < lessons.length(); i++) {
                            String bundleId = lessons.optJSONObject(i) == null
                                    ? ""
                                    : lessons.optJSONObject(i).optString("bundleId", "");
                            if (!bundleId.isEmpty() && !contains(lessonIds, bundleId)) {
                                lessonIds.put(bundleId);
                            }
                        }
                    }
                }
                JSObject result = new JSObject();
                result.put("lessonIds", lessonIds);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Unable to read imported lesson manifests", error);
            }
        });
    }

    private static boolean contains(JSONArray values, String value) {
        for (int i = 0; i < values.length(); i++) {
            if (value.equals(values.optString(i))) return true;
        }
        return false;
    }
}
