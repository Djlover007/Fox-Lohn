package de.foxlohn.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import java.util.Calendar;

// Monatliche Erinnerung "Neue Abrechnung abholen?" – auch nach Neustart des Handys
public class FoxReceiver extends BroadcastReceiver {
    static final String CHANNEL = "fox_lohn_erinnerung";
    static final String ACTION = "de.foxlohn.ERINNERUNG";

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("foxlohn_rem", Context.MODE_PRIVATE);
    }

    private static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, FoxReceiver.class).setAction(ACTION);
        return PendingIntent.getBroadcast(c, 7, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static long nextTime(int day, int hour) {
        Calendar now = Calendar.getInstance();
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, hour);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        c.set(Calendar.DAY_OF_MONTH, 1);
        c.set(Calendar.DAY_OF_MONTH, Math.min(day, c.getActualMaximum(Calendar.DAY_OF_MONTH)));
        if (!c.after(now)) {
            c.set(Calendar.DAY_OF_MONTH, 1);
            c.add(Calendar.MONTH, 1);
            c.set(Calendar.DAY_OF_MONTH, Math.min(day, c.getActualMaximum(Calendar.DAY_OF_MONTH)));
        }
        return c.getTimeInMillis();
    }

    static long schedule(Context c) {
        SharedPreferences p = prefs(c);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = alarmIntent(c);
        if (am == null) {
            return 0;
        }
        am.cancel(pi);
        if (!p.getBoolean("on", false)) {
            return 0;
        }
        long t = nextTime(p.getInt("day", 31), p.getInt("hour", 18));
        if (Build.VERSION.SDK_INT >= 23) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, t, pi);
        }
        return t;
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "Erinnerung Abrechnung", NotificationManager.IMPORTANCE_DEFAULT);
                ch.setDescription("Monatliche Erinnerung, die neue Lohnabrechnung abzuholen");
                nm.createNotificationChannel(ch);
            }
        }
    }

    static void show(Context c, String title, String text) {
        ensureChannel(c);
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (open == null) {
            return;
        }
        open.putExtra("foxAction", "portal");
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 8, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_menu_agenda)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setColor(0xFFE8640C)
                .setAutoCancel(true)
                .setContentIntent(pi);
        try {
            NotificationManagerCompat.from(c).notify(4711, b.build());
        } catch (SecurityException ignored) {
            // Mitteilungen nicht erlaubt
        }
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (ACTION.equals(a)) {
            if (prefs(c).getBoolean("on", false)) {
                show(c, "Neue Lohnabrechnung abholen?", "Tippe hier – Fox Lohn öffnet das Lohnportal und legt die Abrechnung im Archiv ab.");
            }
        }
        schedule(c);
    }
}
