package de.foxlohn.app;

import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LohnPlugin.class);
        registerPlugin(UpdatePlugin.class);
        super.onCreate(savedInstanceState);
    }

    // Zurueck-Taste: offene Ansicht (PDF, Blatt) schliessen statt die App zu beenden
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        WebView w = getBridge() != null ? getBridge().getWebView() : null;
        if (w != null && w.canGoBack()) {
            w.goBack();
            return;
        }
        super.onBackPressed();
    }
}
