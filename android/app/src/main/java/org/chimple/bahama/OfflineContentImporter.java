package org.chimple.bahama;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.StatFs;
import android.database.Cursor;
import android.provider.OpenableColumns;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.StandardCopyOption;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipInputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import java.util.concurrent.atomic.AtomicBoolean;

/** Imports the Phase-1 offline-content archive into Cuba's existing lesson root. */
final class OfflineContentImporter {
    private static final String TAG = "OfflineContentImporter";
    private static final String OUTER_LESSONS_DIR = "lessons";
    private static final String STAGED_BUNDLES_DIR = "bundles";
    private static final int BUFFER_SIZE = 8192;
    private static final AtomicBoolean IMPORT_RUNNING = new AtomicBoolean(false);
    private static final Object CONTENT_LOCK = new Object();
    private static volatile Runnable importCompletedListener;
    private static volatile ImportProgressListener importProgressListener;
    private static volatile boolean importActive;
    private static volatile boolean importCompleted;
    private static volatile String importFailure;
    private static volatile int importPercent = -1;
    private static volatile String importStage = "";

    interface ImportProgressListener {
        void onProgress(int percent, String stage);
        void onFailed(String message);
    }

    private OfflineContentImporter() {}

    static void setImportCompletedListener(Runnable listener) {
        importCompletedListener = listener;
    }

    static void setImportProgressListener(ImportProgressListener listener) {
        importProgressListener = listener;
    }

    static boolean isImportActive() { return importActive; }
    static boolean wasImportCompleted() { return importCompleted; }
    static String getImportFailure() { return importFailure; }
    static int getImportPercent() { return importPercent; }
    static String getImportStage() { return importStage; }

    static void registerExistingObb(Context context) {
        File root = context.getExternalFilesDir(null);
        if (root == null) root = context.getFilesDir();
        try {
            File[] archives = listObbFiles(context.getObbDir());
            Log.i(TAG, "Startup scan: OBB directory=" + context.getObbDir().getAbsolutePath()
                    + ", files=" + archives.length);
            for (File archive : archives) validateAndCopyMetadata(archive, root);
            rebuildBundleIndex(context);
            Log.i(TAG, "Startup scan completed; available storage=" + availableBytes(context.getObbDir()) + " bytes");
        } catch (Exception error) { Log.w(TAG, "Unable to register existing offline OBBs", error); }
    }

    static void handleIntent(Context context, Intent intent) {
        if (intent == null) return;
        Uri uri = intent.getData();
        if (uri == null && Intent.ACTION_SEND.equals(intent.getAction())) {
            Object stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (stream instanceof Uri) uri = (Uri) stream;
        }
        if (uri == null) return;
        if (!IMPORT_RUNNING.compareAndSet(false, true)) {
            Log.w(TAG, "Offline import already in progress; ignoring duplicate request");
            return;
        }
        importActive = true;
        importCompleted = false;
        importFailure = null;
        importPercent = 0;
        importStage = "Starting import";
        Log.i(TAG, "Received offline import intent: action=" + intent.getAction() + ", uri=" + uri);
        final Uri receivedUri = uri;
        new Thread(() -> importArchive(context.getApplicationContext(), receivedUri), "offline-content-import").start();
    }

    private static void importArchive(Context context, Uri uri) {
        File root = context.getExternalFilesDir(null);
        if (root == null) root = context.getFilesDir();
        File incoming = new File(root, "offline-content.obb.tmp");
        File stagedDestination = null;
        try {
            File obbDirectory = context.getObbDir();
            Log.i(TAG, "Import paths: root=" + root.getAbsolutePath()
                    + ", temporary=" + incoming.getAbsolutePath()
                    + ", obbDirectory=" + obbDirectory.getAbsolutePath());
            Log.i(TAG, "Storage before import: rootAvailable=" + availableBytes(root)
                    + " bytes, obbAvailable=" + availableBytes(obbDirectory) + " bytes");
            reportProgress(0, "Starting import");
            Log.i(TAG, "Offline import started");
            long totalBytes = getContentLength(context, uri);
            try (InputStream input = context.getContentResolver().openInputStream(uri);
                 OutputStream output = new FileOutputStream(incoming)) {
                if (input == null) throw new IOException("Unable to open content URI");
                copyWithProgress(input, output, totalBytes, "Copying package", 0, 60);
            }
            Log.i(TAG, "Temporary package copy completed: " + incoming.length() + " bytes");
            reportProgress(60, "Validating package");
            String partId = readPartId(incoming);
            Log.i(TAG, "Manifest partId=" + (partId == null ? "legacy/default" : partId));
            validateAndCopyMetadata(incoming, root);
            if (!obbDirectory.exists() && !obbDirectory.mkdirs()) {
                throw new IOException("Unable to create Cuba OBB directory");
            }
            reportProgress(80, "Saving final OBB");
            File destination = new File(obbDirectory, obbFileName(partId));
            stagedDestination = new File(obbDirectory, destination.getName() + ".tmp");
            Log.i(TAG, "Final OBB destination=" + destination.getAbsolutePath()
                    + ", existingBytes=" + (destination.isFile() ? destination.length() : 0));
            // Stage beside the destination so an interrupted replacement cannot
            // truncate a previously valid OBB. Rename only after the copy is complete.
            deleteRecursively(stagedDestination);
            copyFileWithProgress(incoming, stagedDestination);
            replaceObb(stagedDestination, destination);
            reportProgress(98, "Updating lesson index");
            Log.i(TAG, "Final OBB copy completed: " + destination.length() + " bytes");
            rebuildBundleIndex(context);
            reportProgress(100, "Import completed");
            importActive = false;
            importCompleted = true;
            Log.i(TAG, "Offline content import completed; OBB=" + destination.getAbsolutePath());
            Log.i(TAG, "Import completed successfully; storage remaining=" + availableBytes(obbDirectory) + " bytes");
            Runnable listener = importCompletedListener;
            if (listener != null) {
                try {
                    listener.run();
                } catch (Exception callbackError) {
                    Log.w(TAG, "Unable to notify offline import completion", callbackError);
                }
            }
        } catch (Exception error) {
            Log.e(TAG, "Offline content import failed", error);
            String reason = error.getMessage() == null ? "unknown error" : error.getMessage();
            Log.e(TAG, "Offline import failed: " + reason);
            importActive = false;
            importFailure = "Lessons import failed. Please try again.";
            ImportProgressListener listener = importProgressListener;
            if (listener != null) listener.onFailed("Lessons import failed. Please try again.");
        } finally {
            //noinspection ResultOfMethodCallIgnored
            incoming.delete();
            if (stagedDestination != null) deleteRecursively(stagedDestination);
            IMPORT_RUNNING.set(false);
        }
    }

    private static long getContentLength(Context context, Uri uri) {
        try (Cursor cursor = context.getContentResolver().query(uri,
                new String[]{OpenableColumns.SIZE}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (index >= 0 && !cursor.isNull(index)) return cursor.getLong(index);
            }
        } catch (Exception error) {
            Log.w(TAG, "Unable to determine offline package size", error);
        }
        return -1L;
    }

    private static void copyWithProgress(InputStream input, OutputStream output,
                                         long totalBytes, String phase,
                                         int startPercent, int endPercent) throws IOException {
        byte[] buffer = new byte[BUFFER_SIZE];
        int read;
        long copied = 0L;
        int lastPercent = -1;
        while ((read = input.read(buffer)) != -1) {
            output.write(buffer, 0, read);
            copied += read;
            if (totalBytes > 0) {
                int localPercent = (int) Math.min(100L, (copied * 100L) / totalBytes);
                int step = startPercent + ((localPercent * (endPercent - startPercent)) / 100);
                if (step != lastPercent) {
                    lastPercent = step;
                    String message = "Offline import " + phase + ": " + step + "%";
                    Log.i(TAG, message + " (" + copied + "/" + totalBytes + " bytes)");
                    reportProgress(step, phase);
                }
            }
        }
        if (totalBytes <= 0 || lastPercent < endPercent) {
            Log.i(TAG, "Offline import " + phase + ": " + endPercent + "%");
            reportProgress(endPercent, phase);
        }
    }

    private static void copyFileWithProgress(File source, File destination) throws IOException {
        File parent = destination.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs()) {
            throw new IOException("Unable to create destination directory");
        }
        try (InputStream input = new FileInputStream(source);
             OutputStream output = new FileOutputStream(destination)) {
            copyWithProgress(input, output, source.length(), "Saving final OBB", 80, 98);
        }
    }

    private static void reportProgress(int percent, String stage) {
        importPercent = Math.max(0, Math.min(100, percent));
        importStage = stage;
        ImportProgressListener listener = importProgressListener;
        if (listener != null) {
            try {
                listener.onProgress(Math.max(0, Math.min(100, percent)), stage);
            } catch (Exception error) {
                Log.w(TAG, "Unable to notify import progress", error);
            }
        }
    }

    private static void replaceObb(File staged, File destination) throws IOException {
        if (!staged.isFile()) throw new IOException("Staged OBB copy is missing");
        try {
            Files.move(staged.toPath(), destination.toPath(),
                    StandardCopyOption.REPLACE_EXISTING,
                    StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException error) {
            // Both files are in the same OBB directory. Fall back to the
            // platform move when atomic rename is unavailable.
            Files.move(staged.toPath(), destination.toPath(),
                    StandardCopyOption.REPLACE_EXISTING);
        }
        if (!destination.isFile()) throw new IOException("Final OBB replacement failed");
    }

    private static void validateAndCopyMetadata(File archive, File root) throws IOException {
        boolean hasLessons = false;
        int scannedEntries = 0;
        Log.i(TAG, "Validation started: archive=" + archive.getAbsolutePath() + ", bytes=" + archive.length());
        try (ZipFile zip = new ZipFile(archive)) {
            java.util.Enumeration<? extends ZipEntry> entries = zip.entries();
            while (entries.hasMoreElements()) {
                ZipEntry entry = entries.nextElement();
                scannedEntries++;
                if (scannedEntries == 1 || scannedEntries % 50 == 0) {
                    Log.i(TAG, "Validation scanned archive entry " + scannedEntries);
                }
                String name = safeName(entry.getName());
                if (name == null) throw new IOException("Unsafe archive entry");
                if (entry.isDirectory()) continue;
                if (name.startsWith(OUTER_LESSONS_DIR + "/") && name.endsWith(".zip")) {
                    hasLessons = true;
                } else if (name.equals("manifest.json") || name.equals("curriculum.json")) {
                    String partId = readPartId(archive);
                    String suffix = partId == null ? "" : "-" + partId;
                    File destination = new File(root, "offline-content" + suffix + "-" + name);
                    try (InputStream metadata = zip.getInputStream(entry);
                         OutputStream output = new FileOutputStream(destination)) { copy(metadata, output); }
                }
            }
        }
        if (!hasLessons) throw new IOException("Offline package contains no lesson bundles");
        Log.i(TAG, "Validation completed: " + scannedEntries + " archive entries, hasLessons=" + hasLessons);
    }

    static boolean extractLesson(Context context, String bundleId) throws IOException {
        if (bundleId == null || bundleId.trim().isEmpty()) throw new IOException("bundleId is required");
        File root = context.getExternalFilesDir(null);
        if (root == null) root = context.getFilesDir();
        File temp = new File(root, bundleId + ".offline-tmp");
        File active = new File(root, bundleId);
        File index = new File(active, "index.xml");
        File config = new File(active, "config.json");
        if (index.isFile() || config.isFile()) {
            Log.i(TAG, "Lesson already extracted: " + active.getAbsolutePath());
            return true;
        }
        synchronized (CONTENT_LOCK) {
            Log.i(TAG, "Lesson extraction requested: bundleId=" + bundleId);
            deleteRecursively(temp);
            boolean found = false;
            File[] archives = candidateObbFiles(context, root, bundleId);
            Log.i(TAG, "Lesson extraction candidates=" + archives.length);
            for (File obb : archives) {
                Log.i(TAG, "Searching OBB: " + obb.getName() + " (" + obb.length() + " bytes)");
                try (ZipFile zip = new ZipFile(obb)) {
                    String expected = OUTER_LESSONS_DIR + "/" + bundleId + ".zip";
                    ZipEntry entry = zip.getEntry(expected);
                    if (entry != null && !entry.isDirectory()) {
                        try (InputStream lesson = zip.getInputStream(entry)) {
                            extractLessonZip(lesson, temp);
                            found = true;
                            Log.i(TAG, "Lesson bundle found in " + obb.getName());
                        }
                    }
                }
                if (found) break;
            }
            if (!found) {
                Log.w(TAG, "Lesson bundle not found in available OBBs: " + bundleId);
                return false;
            }
            deleteRecursively(active);
            copyDirectory(temp, active);
            deleteRecursively(temp);
            Log.i(TAG, "Lesson extraction completed: " + active.getAbsolutePath());
            return true;
        }
    }

    private static void extractLessonZip(InputStream source, File destination) throws IOException {
        if (!destination.mkdirs() && !destination.isDirectory()) throw new IOException("Unable to create lesson directory");
        try (ZipInputStream lessonZip = new ZipInputStream(source)) {
            ZipEntry entry;
            boolean hasEntryPoint = false;
            while ((entry = lessonZip.getNextEntry()) != null) {
                String name = safeName(entry.getName());
                if (name == null) throw new IOException("Unsafe lesson entry");
                if (entry.isDirectory()) continue;
                File output = new File(destination, name);
                File parent = output.getParentFile();
                if (parent != null) {
                    // mkdirs() may return false when the directory already exists;
                    // check the final state rather than treating that as failure.
                    parent.mkdirs();
                    if (!parent.isDirectory()) {
                        throw new IOException("Unable to create lesson asset directory: " + parent.getAbsolutePath());
                    }
                }
                try (OutputStream file = new FileOutputStream(output)) { copy(lessonZip, file); }
                if (name.equals("index.xml") || name.equals("config.json")) hasEntryPoint = true;
                lessonZip.closeEntry();
            }
            if (!hasEntryPoint) throw new IOException("Lesson bundle has no index.xml/config.json");
        }
    }

    private static String safeName(String name) {
        if (name == null) return null;
        String normalized = name.replace('\\', '/');
        if (normalized.startsWith("/") || normalized.contains("../") || normalized.equals("..")) return null;
        return normalized;
    }

    private static File[] listObbFiles(File directory) {
        File[] files = directory == null ? null : directory.listFiles((dir, name) -> name.toLowerCase().endsWith(".obb"));
        return files == null ? new File[0] : files;
    }

    private static String obbFileName(String partId) {
        return partId == null || partId.trim().isEmpty() ? "offline-content.obb" : "offline-content-" + safePartId(partId) + ".obb";
    }

    private static String safePartId(String value) {
        return value.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private static String readPartId(File archive) throws IOException {
        try (ZipFile zip = new ZipFile(archive)) {
            ZipEntry entry = zip.getEntry("manifest.json");
            if (entry != null && !entry.isDirectory()) {
                try (InputStream manifest = zip.getInputStream(entry)) {
                    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                    copy(manifest, bytes);
                    try {
                        String partId = new JSONObject(bytes.toString(StandardCharsets.UTF_8.name())).optString("partId", "");
                        return partId.trim().isEmpty() ? null : safePartId(partId.trim());
                    } catch (JSONException error) {
                        throw new IOException("Invalid offline manifest", error);
                    }
                }
            }
        }
        return null;
    }

    private static File[] candidateObbFiles(Context context, File root, String bundleId) throws IOException {
        File index = new File(root, "offline-content-index.json");
        if (index.isFile()) {
            try (InputStream input = new FileInputStream(index)) {
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                copy(input, bytes);
                String fileName = new JSONObject(bytes.toString(StandardCharsets.UTF_8.name())).optString(bundleId, "");
                if (!fileName.isEmpty()) {
                    File mapped = new File(context.getObbDir(), fileName);
                    if (mapped.isFile()) {
                        Log.i(TAG, "Index mapped " + bundleId + " to " + mapped.getName());
                        return new File[]{mapped};
                    }
                    Log.w(TAG, "Index points to missing OBB: " + fileName);
                }
            } catch (Exception error) { Log.w(TAG, "Unable to read offline content index", error); }
        }
        return listObbFiles(context.getObbDir());
    }

    private static void rebuildBundleIndex(Context context) throws IOException {
        File root = context.getExternalFilesDir(null);
        if (root == null) root = context.getFilesDir();
        JSONObject index = new JSONObject();
        File[] archives = listObbFiles(context.getObbDir());
        Log.i(TAG, "Rebuilding lesson index from " + archives.length + " OBB file(s)");
        int mappedLessons = 0;
        for (File archive : archives) {
            Log.i(TAG, "Index scanning " + archive.getName() + " (" + archive.length() + " bytes)");
            try (ZipFile zip = new ZipFile(archive)) {
                ZipEntry entry = zip.getEntry("manifest.json");
                if (entry != null && !entry.isDirectory()) {
                    try (InputStream manifest = zip.getInputStream(entry)) {
                        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                        copy(manifest, bytes);
                        try {
                            JSONArray lessons = new JSONObject(bytes.toString(StandardCharsets.UTF_8.name())).optJSONArray("lessons");
                            if (lessons != null) for (int i = 0; i < lessons.length(); i++) {
                                JSONObject lesson = lessons.optJSONObject(i);
                                String bundleId = lesson == null ? "" : lesson.optString("bundleId", "");
                                if (!bundleId.isEmpty()) {
                                    index.put(bundleId, archive.getName());
                                    mappedLessons++;
                                }
                            }
                        } catch (JSONException error) {
                            throw new IOException("Invalid offline manifest", error);
                        }
                    }
                }
            }
        }
        try (OutputStream output = new FileOutputStream(new File(root, "offline-content-index.json"))) {
            output.write(index.toString().getBytes(StandardCharsets.UTF_8));
        }
        Log.i(TAG, "Lesson index written: " + new File(root, "offline-content-index.json").getAbsolutePath()
                + ", mappedLessons=" + mappedLessons);
    }

    private static long availableBytes(File directory) {
        try {
            StatFs stats = new StatFs(directory.getAbsolutePath());
            return stats.getAvailableBlocksLong() * stats.getBlockSizeLong();
        } catch (Exception error) {
            Log.w(TAG, "Unable to read available storage for " + directory, error);
            return -1L;
        }
    }

    private static void copy(InputStream input, OutputStream output) throws IOException {
        byte[] buffer = new byte[BUFFER_SIZE];
        int read;
        while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
    }

    private static void copyFile(File source, File destination) throws IOException {
        File parent = destination.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs()) {
            throw new IOException("Unable to create destination directory");
        }
        try (InputStream input = new FileInputStream(source);
             OutputStream output = new FileOutputStream(destination)) {
            copy(input, output);
        }
    }

    private static void copyDirectory(File source, File destination) throws IOException {
        if (!destination.exists() && !destination.mkdirs() && !destination.isDirectory()) {
            throw new IOException("Unable to create bundle directory: " + destination.getAbsolutePath());
        }
        if (!source.isDirectory()) {
            throw new IOException("Unable to read staged bundle: " + source.getAbsolutePath());
        }
        Path sourcePath = source.toPath();
        Path destinationPath = destination.toPath();
        try (Stream<Path> paths = Files.walk(sourcePath)) {
            paths.forEach(path -> {
                try {
                    Path relative = sourcePath.relativize(path);
                    Path target = destinationPath.resolve(relative.toString());
                    if (Files.isDirectory(path)) {
                        Files.createDirectories(target);
                    } else {
                        Files.createDirectories(target.getParent());
                        Files.copy(path, target, StandardCopyOption.REPLACE_EXISTING);
                    }
                } catch (IOException error) {
                    throw new ImportCopyException(error);
                }
            });
        } catch (ImportCopyException error) {
            throw error.getIOException();
        }
    }

    private static File[] listDirectories(File directory) throws IOException {
        List<File> result = new ArrayList<>();
        try (Stream<Path> paths = Files.list(directory.toPath())) {
            paths.filter(Files::isDirectory).forEach(path -> result.add(path.toFile()));
        }
        return result.toArray(new File[0]);
    }

    private static final class ImportCopyException extends RuntimeException {
        private final IOException cause;
        ImportCopyException(IOException cause) { this.cause = cause; }
        IOException getIOException() { return cause; }
    }

    private static void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        File[] children = file.listFiles();
        if (children != null) for (File child : children) deleteRecursively(child);
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }
}
