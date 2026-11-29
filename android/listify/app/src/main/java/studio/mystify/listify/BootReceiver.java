package studio.mystify.listify;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Restores future alarms after the phone reboots. The list lives in SharedPreferences. */
public final class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        if (!Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) return;
        Reminders.reschedule(context);
    }
}
