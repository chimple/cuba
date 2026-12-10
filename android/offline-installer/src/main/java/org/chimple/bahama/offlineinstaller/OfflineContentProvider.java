package org.chimple.bahama.offlineinstaller;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/** Streams the bundled OBB without creating a second full-size cache copy. */
public final class OfflineContentProvider extends ContentProvider {
    private static final String ASSET_NAME = "offline-content.obb";

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode) || uri == null || !ASSET_NAME.equals(uri.getLastPathSegment())) {
            throw new FileNotFoundException("Unsupported offline content request");
        }
        final ParcelFileDescriptor[] pipe;
        try {
            pipe = ParcelFileDescriptor.createPipe();
        } catch (IOException error) {
            FileNotFoundException failure = new FileNotFoundException("Unable to create offline content stream");
            failure.initCause(error);
            throw failure;
        }
        new Thread(() -> streamAsset(pipe[1]), "offline-content-stream").start();
        return pipe[0];
    }

    private void streamAsset(ParcelFileDescriptor writeSide) {
        try (InputStream input = getContext().getAssets().open(ASSET_NAME);
             OutputStream output = new ParcelFileDescriptor.AutoCloseOutputStream(writeSide)) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
        } catch (IOException error) {
            try { writeSide.close(); } catch (IOException ignored) { }
        }
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return "application/octet-stream"; }
    @Override public Cursor query(Uri uri, String[] projection, String selection,
                                  String[] selectionArgs, String sortOrder) { return null; }
    @Override public int delete(Uri uri, String selection, String[] selectionArgs) { return 0; }
    @Override public int update(Uri uri, ContentValues values, String selection,
                                String[] selectionArgs) { return 0; }
    @Override public Uri insert(Uri uri, ContentValues values) { return null; }
}
