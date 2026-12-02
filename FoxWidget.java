package de.foxlohn.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

// Startbildschirm-Widget: letzte Abrechnung auf einen Blick
public class FoxWidget extends AppWidgetProvider {

    static int res(Context c, String name, String type) {
        return c.getResources().getIdentifier(name, type, c.getPackageName());
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, FoxWidget.class));
        if (ids != null && ids.length > 0) {
            render(c, m, ids);
        }
    }

    static void render(Context c, AppWidgetManager m, int[] ids) {
        SharedPreferences p = c.getSharedPreferences("foxlohn_widget", Context.MODE_PRIVATE);
        int layout = res(c, "fox_widget", "layout");
        if (layout == 0) {
            return;
        }
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        PendingIntent pi = open == null ? null : PendingIntent.getActivity(c, 9, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), layout);
            v.setTextViewText(res(c, "w_title", "id"), p.getString("title", "Fox Lohn"));
            v.setTextViewText(res(c, "w_value", "id"), p.getString("value", "–"));
            v.setTextViewText(res(c, "w_sub", "id"), p.getString("sub", "Noch keine Abrechnung"));
            if (pi != null) {
                v.setOnClickPendingIntent(res(c, "w_root", "id"), pi);
            }
            m.updateAppWidget(id, v);
        }
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        render(c, m, ids);
    }
}
