package org.chimple.bahama;


import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.content.Intent;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.Plugin;
import ee.forgr.capacitor.social.login.GoogleProvider;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;
import ee.forgr.capacitor.social.login.ModifiedMainActivityForSocialLoginPlugin;
import com.google.firebase.FirebaseApp;
import com.google.firebase.crashlytics.FirebaseCrashlytics;

import android.app.Activity;

import android.util.Log;
import android.widget.Toast;
import android.widget.ImageView;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;

import com.google.android.gms.auth.api.identity.GetPhoneNumberHintIntentRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;

import org.json.JSONObject;


public class MainActivity extends BridgeActivity implements ModifiedMainActivityForSocialLoginPlugin {
    private static Context appContext;
    private static final String TAG = "RespectLauncher";
    private static final String APP_PREFERENCES = "AppPreferences";
    private static final String INSTALL_REFERRER_CONSUMED_KEY =
            "respectInstallReferrerConsumed";
    private static final long STARTUP_SPLASH_MAX_DURATION_MS = 6000L;
    private static final Thread.UncaughtExceptionHandler SYSTEM_CRASH_HANDLER =
            Thread.getDefaultUncaughtExceptionHandler();

    private static String phoneNumber;
    private static ActivityResultLauncher activityResultLauncher;
    // private RespectClientManager respectClientManager; // Declare RespectClientManager
    public static MainActivity instance;
    static String activity_id = "";
    static JSONObject deepLinkData = new JSONObject();
    private View startupSplash;
    private long startupStartedAt;
    private final Handler startupHandler = new Handler(Looper.getMainLooper());
    private final Runnable startupSplashTimeout = this::removeStartupSplash;
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        StartupOrientation.apply(this, getIntent());
        startupStartedAt = SystemClock.uptimeMillis();
        Thread.setDefaultUncaughtExceptionHandler((thread, throwable) ->{
            SharedPreferences sharedPreferences = getSharedPreferences(
                    APP_PREFERENCES,
                    MODE_PRIVATE
            );
            String userId = sharedPreferences.getString("userId", null);
            if(userId !=null){
                FirebaseCrashlytics.getInstance().setUserId(userId);
            }
            FirebaseCrashlytics.getInstance().recordException(throwable);
            if (thread == Looper.getMainLooper().getThread() && SYSTEM_CRASH_HANDLER != null) {
                SYSTEM_CRASH_HANDLER.uncaughtException(thread, throwable);
            }
        });
        // Register plugins
        registerPlugin(PortPlugin.class);
        registerPlugin(RespectXapiPlugin.class);
        registerPlugin(RichLocalNotificationPlugin.class);
//        super.onCreate(savedInstanceState);
//        var respectClientManager = RespectClientManager();
//        respectClientManager.bindService(this);

        registerPlugin(LessonBundlePlugin.class);
        registerPlugin(OfflineContentPlugin.class);
        super.onCreate(savedInstanceState);
        // BridgeActivity switches to its normal theme during onCreate; retain
        // the launch artwork behind the overlay until the WebView takes over.
        getWindow().setBackgroundDrawableResource(R.drawable.new_splash);
        // A view overlay lets WebView draw underneath, unlike a pre-draw gate.
        startupSplash = getLayoutInflater().inflate(R.layout.activity_splash, null);
        startupSplash.setClickable(true);
        addContentView(startupSplash, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        startupHandler.postDelayed(startupSplashTimeout, STARTUP_SPLASH_MAX_DURATION_MS);
        this.bridge.setWebViewClient(new MyCustomWebViewClient(this.bridge, this));
        appContext = this;
        if (shouldCheckInstallReferrer(getIntent())) {
            PortPlugin.checkInstallReferrerOnLaunch();
        }
        View decorView = getWindow().getDecorView();
        int uiOptions = View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN;
        decorView.setSystemUiVisibility(uiOptions);
        // Handle deep linking on cold start
        handleDeepLink(getIntent());
        OfflineContentImporter.handleIntent(this, getIntent());
        FirebaseApp.initializeApp(/*context=*/ this);
        initializeActivityLauncher();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // The launch window can be inflated while Android is still portrait.
        // Reload the drawable after the saved kids-mode orientation is applied
        // so the landscape resource replaces the portrait artwork immediately.
        if (startupSplash instanceof ImageView) {
            ((ImageView) startupSplash).setImageResource(R.drawable.new_splash);
        }
    }

    @Override
    protected void load() {
        // Append after Capacitor's generated plugins so existing SplashScreen.hide()
        // calls (including older live-update bundles) dismiss our startup artwork.
        registerPlugin(StartupSplashPlugin.class);
        super.load();
    }

    private void removeStartupSplash() {
        if (startupSplash == null) return;
        ((ViewGroup) startupSplash.getParent()).removeView(startupSplash);
        startupSplash = null;
        getWindow().setBackgroundDrawable(new ColorDrawable(Color.WHITE));
        startupHandler.removeCallbacks(startupSplashTimeout);
    }

    /** Called on the UI thread after the web app requests the splash handoff. */
    void hideStartupSplash(Runnable onHidden) {
        if (startupSplash == null) {
            onHidden.run();
            return;
        }
        long minimumDuration = getResources().getInteger(R.integer.splash_screen_duration_ms);
        long remaining = startupStartedAt + minimumDuration - SystemClock.uptimeMillis();
        if (remaining > 0) {
            new Handler(Looper.getMainLooper()).postDelayed(
                    () -> hideStartupSplash(onHidden), remaining);
            return;
        }
        // The web app has requested the handoff after its landing content is ready.
        bridge.getWebView().postVisualStateCallback(0, new WebView.VisualStateCallback() {
            @Override
            public void onComplete(long requestId) {
                removeStartupSplash();
                onHidden.run();
            }
        });
    }

    public void initializeActivityLauncher() {
        // Register the ActivityResultLauncher for Phone Number Hint
        ActivityResultLauncher<IntentSenderRequest> phoneNumberHintLauncher = registerForActivityResult (
                new ActivityResultContracts.StartIntentSenderForResult(),
                result -> {
                    if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                        try {
                            String _phoneNumber = Identity.getSignInClient(this)
                                    .getPhoneNumberFromIntent(result.getData());
                            if (_phoneNumber != null && _phoneNumber.length() > 10) {
                                phoneNumber = _phoneNumber.substring(_phoneNumber.length() - 10);
                            } else {
                                phoneNumber = _phoneNumber;
                            }
                            PortPlugin.isNumberSelected();
                        } catch (ApiException e) {
                            Log.e("TAG", "Failed to retrieve phone number", e);
                        }
                    }
                });
        activityResultLauncher = phoneNumberHintLauncher;
    }

    public static void  promptPhoneNumbers(){
        GetPhoneNumberHintIntentRequest request = GetPhoneNumberHintIntentRequest.builder().build();
        // Request Phone Number Hint Intent
        Identity.getSignInClient(appContext)
                .getPhoneNumberHintIntent(request)
                .addOnSuccessListener(pendingIntent -> {
                    try {
                        // Launch the PendingIntent properly using IntentSenderRequest
                        activityResultLauncher.launch(new IntentSenderRequest.Builder(pendingIntent).build());
                    } catch (Exception e) {
                        Log.e("TAG", "Launching Phone Number Hint failed", e);
                    }
                })
                .addOnFailureListener(e -> Log.e("TAG", "Phone Number Hint Request failed", e));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleDeepLink(intent);
        OfflineContentImporter.handleIntent(this, intent);
        }
    public void onResume() {
        super.onResume();
    }

    @Override
    public void onDestroy() {
        startupHandler.removeCallbacks(startupSplashTimeout);
        super.onDestroy();
    }

    private void handleDeepLink(Intent intent) {
        if (intent == null || intent.getData() == null) {
            return;
        }

        if (!setRespectLaunchData(intent.getData())) {
            return;
        }

        // RESPECT launches a full-screen Lido activity. Lock here,
        // before the web player initializes, to prevent portrait UI.
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);

        // The web app independently retries launch preparation until its data is ready.
        // Do not delay this event: a warm Cuba activity otherwise briefly shows the
        // previous student-selection screen before the RESPECT lesson is opened.
        PortPlugin.sendLaunch();
    }

    static void handleInstallReferrer(String installReferrer) {
        try {
            String decodedReferrer = Uri.decode(installReferrer);
            Uri referrerData;
            if (decodedReferrer.startsWith("intent://")
                    || decodedReferrer.startsWith("https://")
                    || decodedReferrer.startsWith("http://")) {
                Intent referrerIntent = Intent.parseUri(
                        decodedReferrer, Intent.URI_INTENT_SCHEME
                );
                referrerData = referrerIntent.getData();
            } else {
                // Play referrers are query strings; retain nested encoded values.
                referrerData = new Uri.Builder()
                        .scheme("https")
                        .authority("play-referrer")
                        .encodedQuery(installReferrer)
                        .build();
            }
            boolean hasActivityId = referrerData != null
                    && referrerData.getQueryParameter("activity_id") != null;
            boolean hasChimpleLessonId = referrerData != null
                    && referrerData.getQueryParameter("chimple_lesson_id") != null;
            String activityId = hasActivityId
                    ? referrerData.getQueryParameter("activity_id") : "";
            String chimpleLessonId = hasChimpleLessonId
                    ? referrerData.getQueryParameter("chimple_lesson_id") : "";
            // Play delivers a deferred RESPECT launch as referrer text rather than an intent.
            if (setRespectLaunchData(referrerData)) {
                PortPlugin.sendLaunch();
            } else {
                Log.d(TAG, "Install referrer lesson handoff=false");
            }
        } catch (Exception exception) {
            Log.w(TAG, "Unable to read the install referrer launch data", exception);
        }
    }

    private static boolean setRespectLaunchData(Uri data) {
        String activityId = data == null ? null : data.getQueryParameter("activity_id");
        if (activityId == null || activityId.isEmpty()) {
            return false;
        }

        try {
            JSONObject launchData = new JSONObject();
            for (String key : data.getQueryParameterNames()) {
                launchData.put(key, data.getQueryParameter(key));
            }
            activity_id = activityId;
            deepLinkData = launchData;
        } catch (Exception e) {
            return false;
        }

        return true;
    }

    static void markInstallReferrerConsumed(Context context) {
        if (context == null) {
            return;
        }

        context.getSharedPreferences(APP_PREFERENCES, MODE_PRIVATE)
                .edit()
                .putBoolean(INSTALL_REFERRER_CONSUMED_KEY, true)
                .apply();
    }

    private boolean shouldCheckInstallReferrer(Intent intent) {
        String activityId = intent == null || intent.getData() == null
                ? null : intent.getData().getQueryParameter("activity_id");
        if (activityId != null && !activityId.isEmpty()) {
            return false;
        }

        return !getSharedPreferences(APP_PREFERENCES, MODE_PRIVATE)
                .getBoolean(INSTALL_REFERRER_CONSUMED_KEY, false);
    }


    public static Context getAppContext() {
        return appContext;
    }
    public static String getPhoneNumber() {
        return phoneNumber;
    }

    @Override
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        // Handle Google Sign-In result
        if (requestCode >= GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MIN && requestCode < GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MAX) {
            PluginHandle pluginHandle = getBridge().getPlugin("SocialLogin");
            if (pluginHandle == null) {
                Log.i("Google Activity Result", "SocialLogin login handle is null");
                return;
            }
            Plugin plugin = pluginHandle.getInstance();
            if (!(plugin instanceof SocialLoginPlugin)) {
                Log.i("Google Activity Result", "SocialLogin plugin instance is not SocialLoginPlugin");
                return;
            }
            ((SocialLoginPlugin) plugin).handleGoogleLoginIntent(requestCode, data);
        }
    }

    @Override
    public void IHaveModifiedTheMainActivityForTheUseWithSocialLoginPlugin() {
        // This method is required by the ModifiedMainActivityForSocialLoginPlugin interface
        // It's used to verify that the MainActivity has been properly modified
    }
}
