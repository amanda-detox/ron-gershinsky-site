package studio.mystify.listify;

import android.content.Context;
import android.webkit.JavascriptInterface;

/** window.ListifyNative inside the Listify WebView. */
public final class ListifyBridge {
    private final Context app;

    ListifyBridge(Context context) {
        app = context.getApplicationContext();
    }

    @JavascriptInterface
    public boolean isNative() {
        return true;
    }

    @JavascriptInterface
    public String getAppVersion() {
        return BuildConfig.VERSION_NAME;
    }

    @JavascriptInterface
    public void syncReminders(String json) {
        Reminders.sync(app, json);
    }

    @JavascriptInterface
    public void testNotification(String sound, boolean vibrate) {
        Reminders.test(app, sound, vibrate);
    }
}
