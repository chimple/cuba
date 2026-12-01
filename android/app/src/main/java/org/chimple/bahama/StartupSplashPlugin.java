package org.chimple.bahama;

import com.capacitorjs.plugins.splashscreen.SplashScreenPlugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Connects the web startup handoff to MainActivity's launch artwork. */
@CapacitorPlugin(name = "SplashScreen")
public final class StartupSplashPlugin extends SplashScreenPlugin {
    @Override
    @PluginMethod
    public void hide(PluginCall call) {
        if (!(getActivity() instanceof MainActivity)) {
            super.hide(call);
            return;
        }
        MainActivity activity = (MainActivity) getActivity();
        activity.runOnUiThread(() -> activity.hideStartupSplash(() -> super.hide(call)));
    }
}
