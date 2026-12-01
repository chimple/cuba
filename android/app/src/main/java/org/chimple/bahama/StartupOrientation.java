package org.chimple.bahama;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;

/** Keeps the startup activity in the saved mode until JavaScript resolves it. */
final class StartupOrientation {
    private StartupOrientation() {}

    static void apply(Activity activity, Intent launchIntent) {
        Uri launchData = launchIntent == null ? null : launchIntent.getData();
        String activityId = launchData == null
                ? null : launchData.getQueryParameter("activity_id");
        if (activityId != null && !activityId.isEmpty()) {
            activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
            return;
        }
        String mode = activity.getSharedPreferences("CapacitorStorage", Activity.MODE_PRIVATE)
                .getString("startupMode", null);
        // Cuba's launcher was historically landscape. Keep that safe default
        // until JavaScript has persisted a mode (first launch/cleared storage).
        int orientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE;
        if ("OPS_CONSOLE".equals(mode)) {
            orientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        } else if ("TEACHER".equals(mode)) {
            orientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        } else if ("PARENT".equals(mode) || "SCHOOL".equals(mode)
                || "TEACHER_HOME".equals(mode) || "TEACHER_SCHOOL".equals(mode)) {
            orientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE;
        }
        activity.setRequestedOrientation(orientation);
    }
}
