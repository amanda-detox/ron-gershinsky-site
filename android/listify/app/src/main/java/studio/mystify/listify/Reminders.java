package studio.mystify.listify;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Exact local alarms for Listify reminders. The web view sends the full list;
 * this class replaces the previous alarms so a cleared or deleted item stops.
 * Each sound and vibrate choice has its own notification channel, because
 * Android 8+ will not change a channel's sound after it is created.
 */
public final class Reminders {
    private static final String PREFS = "listify_reminders";
    private static final String KEY = "json";
    private static final String ACTION = "studio.mystify.listify.FIRE";
    private static final String[] SOUNDS = {"default", "chime", "bell", "soft", "silent"};
    private static final long SOON = 1000L;

    private Reminders() {}

    static synchronized void sync(Context context, String json) {
        Context app = context.getApplicationContext();
        SharedPreferences prefs = prefs(app);
        cancelAll(app, parse(prefs.getString(KEY, "[]")));
        String raw = json == null ? "[]" : json;
        prefs.edit().putString(KEY, raw).apply();
        scheduleAll(app, parse(raw));
    }

    static synchronized void reschedule(Context context) {
        Context app = context.getApplicationContext();
        List<Reminder> list = parse(prefs(app).getString(KEY, "[]"));
        cancelAll(app, list);
        scheduleAll(app, list);
    }

    static void test(Context context, String sound, boolean vibrate) {
        show(context, "בדיקת התראה · ליסטיפיי", "ליסטיפיי", sound, vibrate, "test", "test");
    }

    static void show(Context context, String title, String body, String sound, boolean vibrate, String itemId, String kind) {
        Context app = context.getApplicationContext();
        ensureChannels(app);
        String channel = channelId(sound, vibrate);
        Notification.Builder builder = new Notification.Builder(app, channel)
                .setSmallIcon(R.drawable.ic_stat_clock)
                .setContentTitle(title == null ? "" : title)
                .setContentText(body == null ? "" : body)
                .setAutoCancel(true)
                .setContentIntent(openApp(app))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setWhen(System.currentTimeMillis())
                .setShowWhen(true);
        NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(code(itemId == null ? "" : itemId, kind), builder.build());
    }

    private static void scheduleAll(Context app, List<Reminder> list) {
        AlarmManager am = (AlarmManager) app.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long now = System.currentTimeMillis();
        for (int i = 0; i < list.size(); i++) {
            Reminder r = list.get(i);
            if (!r.notify) continue;
            if (r.atEpochMs > now + SOON) {
                scheduleOne(app, am, r, "main", r.atEpochMs, r.title, r.listName);
            }
            long early = earlyOffset(r.early);
            long earlyAt = r.atEpochMs - early;
            if (early > 0 && earlyAt > now + SOON) {
                scheduleOne(app, am, r, "early", earlyAt, r.title, r.listName);
            }
        }
    }

    private static void scheduleOne(Context app, AlarmManager am, Reminder r, String kind, long when, String title, String body) {
        Intent intent = alarmIntent(app, r.itemId, kind);
        intent.putExtra("kind", kind);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("sound", r.sound);
        intent.putExtra("vibrate", r.vibrate);
        intent.putExtra("itemId", r.itemId);
        PendingIntent pi = PendingIntent.getBroadcast(app, code(r.itemId, kind), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean exact = true;
        if (Build.VERSION.SDK_INT >= 31) exact = am.canScheduleExactAlarms();
        try {
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
        } catch (SecurityException ignored) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
        }
    }

    private static void cancelAll(Context app, List<Reminder> list) {
        AlarmManager am = (AlarmManager) app.getSystemService(Context.ALARM_SERVICE);
        NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        for (int i = 0; i < list.size(); i++) {
            Reminder r = list.get(i);
            cancelOne(app, am, r.itemId, "main");
            cancelOne(app, am, r.itemId, "early");
            if (nm != null) {
                nm.cancel(code(r.itemId, "main"));
                nm.cancel(code(r.itemId, "early"));
            }
        }
    }

    private static void cancelOne(Context app, AlarmManager am, String itemId, String kind) {
        if (am == null) return;
        Intent intent = alarmIntent(app, itemId, kind);
        PendingIntent pi = PendingIntent.getBroadcast(app, code(itemId, kind), intent, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pi == null) return;
        am.cancel(pi);
        pi.cancel();
    }

    private static Intent alarmIntent(Context app, String itemId, String kind) {
        Intent intent = new Intent(app, AlarmReceiver.class);
        intent.setAction(ACTION);
        intent.setData(Uri.parse("listify://alarm/" + kind + "/" + Uri.encode(itemId == null ? "" : itemId)));
        return intent;
    }

    private static PendingIntent openApp(Context app) {
        Intent open = new Intent(app, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(app, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void ensureChannels(Context app) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
        for (int i = 0; i < SOUNDS.length; i++) {
            for (int v = 0; v < 2; v++) {
                boolean vibrate = v == 1;
                String sound = SOUNDS[i];
                String id = channelId(sound, vibrate);
                NotificationChannel channel = new NotificationChannel(id, channelName(sound, vibrate), NotificationManager.IMPORTANCE_HIGH);
                channel.setDescription("ליסטיפיי");
                channel.enableVibration(vibrate);
                if (vibrate) channel.setVibrationPattern(new long[]{0, 180, 120, 220});
                else channel.setVibrationPattern(new long[]{0});
                if ("silent".equals(sound)) channel.setSound(null, null);
                else if ("default".equals(sound)) channel.setSound(Settings.System.DEFAULT_NOTIFICATION_URI, attrs);
                else channel.setSound(rawUri(app, sound), attrs);
                nm.createNotificationChannel(channel);
            }
        }
    }

    static String channelId(String sound, boolean vibrate) {
        return "listify_" + normSound(sound) + "_v" + (vibrate ? "1" : "0");
    }

    private static String channelName(String sound, boolean vibrate) {
        String name;
        if ("chime".equals(sound)) name = "צלצול עדין";
        else if ("bell".equals(sound)) name = "פעמון";
        else if ("soft".equals(sound)) name = "צליל רך";
        else if ("silent".equals(sound)) name = "שקט";
        else name = "ברירת מחדל";
        return name + (vibrate ? " · רטט" : " · בלי רטט");
    }

    private static String normSound(String sound) {
        for (int i = 0; i < SOUNDS.length; i++) if (SOUNDS[i].equals(sound)) return sound;
        return "default";
    }

    private static Uri rawUri(Context app, String sound) {
        int id;
        if ("chime".equals(sound)) id = R.raw.chime;
        else if ("bell".equals(sound)) id = R.raw.bell;
        else id = R.raw.soft;
        return Uri.parse("android.resource://" + app.getPackageName() + "/" + id);
    }

    private static long earlyOffset(String early) {
        if ("15m".equals(early)) return 15L * 60L * 1000L;
        if ("1h".equals(early)) return 60L * 60L * 1000L;
        if ("1d".equals(early)) return 24L * 60L * 60L * 1000L;
        return 0L;
    }

    private static int code(String itemId, String kind) {
        return (kind + ":" + itemId).hashCode();
    }

    private static SharedPreferences prefs(Context app) {
        return app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static List<Reminder> parse(String json) {
        List<Reminder> out = new ArrayList<Reminder>();
        if (json == null || json.length() == 0) return out;
        try {
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                String itemId = o.optString("itemId", "");
                if (itemId.length() == 0) itemId = o.optString("id", "");
                if (itemId.length() == 0) continue;
                long at = (long) o.optDouble("atEpochMs", 0);
                if (at <= 0) continue;
                String id = o.optString("id", itemId);
                boolean notify = !o.has("notify") || o.optBoolean("notify", true);
                boolean vibrate = !o.has("vibrate") || o.optBoolean("vibrate", true);
                out.add(new Reminder(id, itemId, o.optString("title", ""), o.optString("listName", ""), at, notify, normSound(o.optString("sound", "default")), vibrate, o.optString("early", "none")));
            }
        } catch (Exception ignored) {
            return new ArrayList<Reminder>();
        }
        return out;
    }

    private static final class Reminder {
        final String id;
        final String itemId;
        final String title;
        final String listName;
        final long atEpochMs;
        final boolean notify;
        final String sound;
        final boolean vibrate;
        final String early;

        Reminder(String id, String itemId, String title, String listName, long atEpochMs, boolean notify, String sound, boolean vibrate, String early) {
            this.id = id;
            this.itemId = itemId;
            this.title = title;
            this.listName = listName;
            this.atEpochMs = atEpochMs;
            this.notify = notify;
            this.sound = sound;
            this.vibrate = vibrate;
            this.early = early;
        }
    }
}
