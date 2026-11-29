package studio.mystify.listify;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fires one scheduled Listify reminder, including an early one. */
public final class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String kind = intent.getStringExtra("kind");
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String sound = intent.getStringExtra("sound");
        boolean vibrate = intent.getBooleanExtra("vibrate", true);
        String itemId = intent.getStringExtra("itemId");
        if (title == null) title = "";
        if (body == null) body = "";
        if ("early".equals(kind)) {
            Reminders.show(context, "תזכורת מוקדמת · ליסטיפיי", title, sound, vibrate, itemId, "early");
        } else {
            String shown = title.length() == 0 ? "ליסטיפיי" : title;
            String text = body.length() == 0 ? "ליסטיפיי" : body;
            Reminders.show(context, shown, text, sound, vibrate, itemId, "main");
        }
    }
}
