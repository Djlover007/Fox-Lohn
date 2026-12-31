package de.foxlohn.app;

import android.app.Activity;
import android.app.Dialog;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.result.ActivityResult;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.fragment.app.FragmentActivity;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

// Fox Lohn: Lohnportal in einem eigenen Fenster, Abrechnungen (PDF) abfangen und auf dem Handy ablegen.
@CapacitorPlugin(name = "Lohn")
public class LohnPlugin extends Plugin {

    private WebView pv;
    private Dialog pd;
    private String pvStart = "";
    private boolean pvDesktop = false;
    private ValueCallback<Uri[]> fileCb;
    private PluginCall portalCall;
    private static final String DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

    private static int dp(Context c, int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics());
    }

    private File dir() {
        File d = new File(getContext().getFilesDir(), "lohn");
        if (!d.exists()) {
            d.mkdirs();
        }
        return d;
    }

    private File inDir(String path) throws Exception {
        File f = new File(path == null ? "" : path);
        if (!f.getCanonicalPath().startsWith(dir().getCanonicalPath() + File.separator)) {
            throw new Exception("Datei liegt nicht im Archiv");
        }
        return f;
    }

    private void toastUi(final String m) {
        final Activity a = getActivity();
        if (a != null) {
            a.runOnUiThread(() -> Toast.makeText(a, m, Toast.LENGTH_LONG).show());
        }
    }

    // ---------------- Lohnportal ----------------

    // Wird ganz am Anfang jeder Seite eingefuegt: merkt sich erzeugte Blob-Dateien (PDFs aus Web-Apps),
    // damit sie auch nach "revokeObjectURL" noch gespeichert werden koennen.
    private static String hookJs() {
        return "(function(){if(window.__foxLohn)return;window.__foxLohn=1;window.__foxBlobs={};window.__foxLast=null;window.__foxHdr={};"
                + "var HR=/^(authorization|x-xsrf-token|x-csrf-token|x-auth-token|x-access-token|x-requested-with|x-api-key)$/i;"
                + "function cdName(cd){var m=/filename\\*?=(?:UTF-8'')?\"?([^\";]+)/i.exec(cd||'');try{return m?decodeURIComponent(m[1]):'';}catch(e){return m?m[1]:'';}}"
                + "window.__foxSend=function(b,name){try{var r=new FileReader();r.onload=function(){var s=String(r.result);"
                + "FoxLohn.blob(s.substring(s.indexOf(',')+1),name||'',b.type||'');};r.readAsDataURL(b);}catch(e){}};"
                + "function isFile(ct,cd){return /pdf/i.test(ct||'')||/attachment/i.test(cd||'');}"
                + "try{var sh=XMLHttpRequest.prototype.setRequestHeader;XMLHttpRequest.prototype.setRequestHeader=function(n,v){try{if(HR.test(n))window.__foxHdr[n]=v;}catch(e){}return sh.apply(this,arguments);};"
                + "var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(){var x=this;try{x.addEventListener('load',function(){try{"
                + "var ct=x.getResponseHeader('content-type')||'',cd=x.getResponseHeader('content-disposition')||'';"
                + "if(x.status<400&&isFile(ct,cd)&&(x.responseType==='blob'||x.responseType==='arraybuffer')){var b=x.response instanceof Blob?x.response:new Blob([x.response],{type:ct});window.__foxSend(b,cdName(cd));}"
                + "}catch(e){}});}catch(e){}return xo.apply(this,arguments);};}catch(e){}"
                + "try{var of=window.fetch;window.fetch=function(inp,init){try{var h=init&&init.headers;if(h){if(typeof h.forEach==='function'&&!Array.isArray(h))h.forEach(function(v,n){if(HR.test(n))window.__foxHdr[n]=v;});"
                + "else Object.keys(h).forEach(function(n){if(HR.test(n))window.__foxHdr[n]=h[n];});}}catch(e){}"
                + "return of.apply(this,arguments).then(function(r){try{var ct=r.headers.get('content-type')||'',cd=r.headers.get('content-disposition')||'';"
                + "if(r.ok&&isFile(ct,cd))r.clone().blob().then(function(b){window.__foxSend(b,cdName(cd));});}catch(e){}return r;});};}catch(e){}"
                + "var oc=URL.createObjectURL;URL.createObjectURL=function(b){var u=oc.apply(URL,arguments);"
                + "try{if(b&&b.size){window.__foxBlobs[u]=b;if(/pdf/i.test(b.type||''))window.__foxLast=u;}}catch(e){}return u;};"
                + "var rv=URL.revokeObjectURL;URL.revokeObjectURL=function(u){var a=arguments;setTimeout(function(){try{rv.apply(URL,a);}catch(e){}},60000);};"
                + "var wo=window.open;window.open=function(u){try{var s=String(u||'');if(/^(blob:|data:)/.test(s)){window.__foxGrab(s,'');return null;}}catch(e){}return wo.apply(window,arguments);};"
                + "window.__foxGrab=function(u,name){var b=window.__foxBlobs[u];if(b){window.__foxSend(b,name);return;}"
                + "fetch(u).then(function(x){return x.blob();}).then(function(b){window.__foxSend(b,name);}).catch(function(e){FoxLohn.fail(String(e));});};"
                + "window.__foxFetch=function(u,name){fetch(u,{credentials:'include',headers:window.__foxHdr||{}}).then(function(r){if(!r.ok)throw new Error('Server meldet '+r.status);"
                + "var cd=r.headers.get('content-disposition')||'';return r.blob().then(function(b){window.__foxSend(b,cdName(cd)||name);});})"
                + ".catch(function(e){FoxLohn.jsFail(u,name,String(e&&e.message||e));});};"
                + "})();";
    }

    private void injectHook(WebView w) {
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            Set<String> rules = new HashSet<>();
            rules.add("*");
            WebViewCompat.addDocumentStartJavaScript(w, hookJs(), rules);
        }
    }

    private class LohnBridge {
        @JavascriptInterface
        public void retry() {
            final Activity a = getActivity();
            if (a != null && pv != null) {
                a.runOnUiThread(() -> {
                    if (pv != null) {
                        pv.loadUrl(pvStart);
                    }
                });
            }
        }

        @JavascriptInterface
        public void jsFail(String u, String name, String msg) {
            nativeDownload(u, null, name, "application/pdf", msg);
        }

        @JavascriptInterface
        public void submitted() {
            lastSubmit = System.currentTimeMillis();
        }

        @JavascriptInterface
        public void browser() {
            openInBrowser(pvStart);
        }

        @JavascriptInterface
        public void blob(String b64, String name, String mime) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                store(data, name, mime, "portal");
            } catch (Exception e) {
                toastUi("Speichern fehlgeschlagen: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void fail(String msg) {
            toastUi("Die Datei konnte nicht gelesen werden: " + msg);
        }

        @JavascriptInterface
        public void none() {
            toastUi("Auf dieser Seite ist keine PDF zu finden. Öffne zuerst eine Abrechnung.");
        }
    }

    @PluginMethod(returnType = PluginMethod.RETURN_PROMISE)
    public void openPortal(final PluginCall call) {
        final String url = call.getString("url", "");
        final boolean desktop = Boolean.TRUE.equals(call.getBoolean("desktop", false));
        final Activity act = getActivity();
        if (act == null || url == null || !url.startsWith("https://")) {
            call.reject("Die Adresse muss mit https:// beginnen");
            return;
        }
        if (pd != null && pd.isShowing()) {
            call.reject("Das Portal ist schon offen");
            return;
        }
        act.runOnUiThread(() -> {
            try {
                if (pv == null || pvDesktop != desktop) {
                    if (pv != null) {
                        pv.destroy();
                    }
                    pv = new WebView(act);
                    pvDesktop = desktop;
                    WebSettings st = pv.getSettings();
                    st.setJavaScriptEnabled(true);
                    st.setDomStorageEnabled(true);
                    st.setDatabaseEnabled(true);
                    st.setSupportMultipleWindows(false);
                    st.setJavaScriptCanOpenWindowsAutomatically(true);
                    st.setBuiltInZoomControls(true);
                    st.setDisplayZoomControls(false);
                    st.setLoadWithOverviewMode(true);
                    st.setUseWideViewPort(true);
                    if (desktop) {
                        st.setUserAgentString(DESKTOP_UA);
                    }
                    CookieManager.getInstance().setAcceptCookie(true);
                    CookieManager.getInstance().setAcceptThirdPartyCookies(pv, true);
                    pv.addJavascriptInterface(new LohnBridge(), "FoxLohn");
                    injectHook(pv);
                    pv.setDownloadListener((u, ua, cd, mime, len) -> download(u, ua, cd, mime));
                    pvStart = "";
                }
                if (pv.getParent() != null) {
                    ((ViewGroup) pv.getParent()).removeView(pv);
                }
                String cur = pv.getUrl();
                if (cur == null || cur.startsWith("about:") || !url.equals(pvStart)) {
                    pvStart = url;
                    pv.clearHistory();
                    pv.loadUrl(url);
                }

                LinearLayout root = new LinearLayout(act);
                root.setOrientation(LinearLayout.VERTICAL);
                root.setBackgroundColor(Color.WHITE);
                LinearLayout bar = new LinearLayout(act);
                bar.setOrientation(LinearLayout.HORIZONTAL);
                bar.setGravity(Gravity.CENTER_VERTICAL);
                bar.setBackgroundColor(Color.rgb(17, 17, 20));
                bar.setPadding(dp(act, 4), dp(act, 6), dp(act, 8), dp(act, 6));
                Button close = new Button(act);
                close.setText("✕");
                close.setTextColor(Color.WHITE);
                close.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
                close.setBackgroundColor(Color.TRANSPARENT);
                bar.addView(close, new LinearLayout.LayoutParams(dp(act, 48), dp(act, 46)));
                Button back = new Button(act);
                back.setText("‹");
                back.setTextColor(Color.WHITE);
                back.setTextSize(TypedValue.COMPLEX_UNIT_SP, 26);
                back.setBackgroundColor(Color.TRANSPARENT);
                bar.addView(back, new LinearLayout.LayoutParams(dp(act, 44), dp(act, 46)));
                Button reload = new Button(act);
                reload.setText("↻");
                reload.setTextColor(Color.WHITE);
                reload.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
                reload.setBackgroundColor(Color.TRANSPARENT);
                bar.addView(reload, new LinearLayout.LayoutParams(dp(act, 44), dp(act, 46)));
                final TextView t = new TextView(act);
                t.setTextColor(Color.rgb(220, 220, 220));
                t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
                t.setMaxLines(1);
                t.setEllipsize(android.text.TextUtils.TruncateAt.END);
                t.setPadding(dp(act, 4), 0, dp(act, 6), 0);
                t.setText(pv.getTitle() == null ? "Lohnportal" : pv.getTitle());
                bar.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                Button grab = new Button(act);
                grab.setText("↓ PDF");
                grab.setAllCaps(false);
                grab.setTextColor(Color.WHITE);
                grab.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
                grab.setBackgroundColor(Color.rgb(232, 100, 12));
                grab.setPadding(dp(act, 12), 0, dp(act, 12), 0);
                bar.addView(grab, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(act, 40)));
                root.addView(bar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                final ProgressBar pb = new ProgressBar(act, null, android.R.attr.progressBarStyleHorizontal);
                pb.setMax(100);
                pb.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.rgb(232, 100, 12)));
                root.addView(pb, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(act, 3)));
                root.addView(pv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

                pv.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageStarted(WebView view, String u, android.graphics.Bitmap fav) {
                        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                            view.evaluateJavascript(hookJs(), null);
                        }
                    }

                    @Override
                    public void onPageFinished(WebView view, String u) {
                        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                            view.evaluateJavascript(hookJs(), null);
                        }
                        CookieManager.getInstance().flush();
                        fillLogin(view, u);
                        String ti = view.getTitle();
                        t.setText(ti == null || ti.isEmpty() ? u : ti);
                    }

                    @Override
                    public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, android.webkit.WebResourceRequest req) {
                        return intercept(req);
                    }

                    @Override
                    public void onReceivedError(WebView view, android.webkit.WebResourceRequest req, android.webkit.WebResourceError err) {
                        if (req.isForMainFrame()) {
                            showError(view, "Seite nicht erreichbar", err.getDescription() + " (Fehler " + err.getErrorCode() + ")\n" + req.getUrl());
                        }
                    }

                    @Override
                    public void onReceivedHttpError(WebView view, android.webkit.WebResourceRequest req, android.webkit.WebResourceResponse resp) {
                        if (req.isForMainFrame() && resp.getStatusCode() >= 500) {
                            showError(view, "Das Portal meldet einen Fehler", "Server-Antwort " + resp.getStatusCode() + " " + resp.getReasonPhrase() + "\n" + req.getUrl());
                        }
                    }

                    @Override
                    public void onReceivedSslError(WebView view, final android.webkit.SslErrorHandler handler, final android.net.http.SslError error) {
                        final String host = Uri.parse(error.getUrl()).getHost();
                        if (host != null && sslOk.contains(host)) {
                            handler.proceed();
                            return;
                        }
                        new android.app.AlertDialog.Builder(act)
                                .setTitle("Problem mit dem Zertifikat")
                                .setMessage(sslReason(error) + "\n\nAdresse: " + host
                                        + "\n\nNur fortfahren, wenn du sicher bist, dass das wirklich dein Lohnportal ist (z. B. weil es im Chrome-Browser ohne Warnung aufgeht).")
                                .setPositiveButton("Trotzdem öffnen", (di, w) -> {
                                    if (host != null) {
                                        sslOk.add(host);
                                    }
                                    handler.proceed();
                                })
                                .setNegativeButton("Abbrechen", (di, w) -> {
                                    handler.cancel();
                                    showError(view, "Zertifikat abgelehnt", sslReason(error) + "\n" + error.getUrl());
                                })
                                .setCancelable(false)
                                .show();
                    }

                    @Override
                    public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                        toastUi("Das Portal-Fenster ist abgestürzt. Bitte neu öffnen.");
                        try {
                            if (pd != null) {
                                pd.dismiss();
                            }
                            if (pv != null) {
                                ((ViewGroup) pv.getParent()).removeView(pv);
                                pv.destroy();
                            }
                        } catch (Exception ignored) {
                            // egal
                        }
                        pv = null;
                        return true;
                    }

                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest req) {
                        String s = req.getUrl().toString();
                        if (s.startsWith("https://") || s.startsWith("http://") || s.startsWith("blob:") || s.startsWith("data:")) {
                            return false;
                        }
                        if (s.startsWith("mailto:") || s.startsWith("tel:")) {
                            try {
                                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(s));
                                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                act.startActivity(i);
                            } catch (Exception ignored) {
                                // keine passende App
                            }
                        }
                        return true;
                    }
                });
                pv.setWebChromeClient(new WebChromeClient() {
                    @Override
                    public void onProgressChanged(WebView view, int p) {
                        pb.setProgress(p);
                        pb.setVisibility(p >= 100 ? android.view.View.INVISIBLE : android.view.View.VISIBLE);
                    }

                    @Override
                    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                        if (fileCb != null) {
                            fileCb.onReceiveValue(null);
                        }
                        fileCb = cb;
                        try {
                            Intent i = params.createIntent();
                            if (portalCall == null) {
                                throw new Exception("kein Aufruf");
                            }
                            startActivityForResult(portalCall, i, "portalFile");
                            return true;
                        } catch (Exception e) {
                            fileCb = null;
                            toastUi("Dateiauswahl nicht möglich");
                            return false;
                        }
                    }
                });

                final Dialog d = new Dialog(act, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
                pd = d;
                portalCall = call;
                call.setKeepAlive(true);
                getBridge().saveCall(call);
                close.setOnClickListener(v -> d.dismiss());
                back.setOnClickListener(v -> {
                    if (pv.canGoBack()) {
                        pv.goBack();
                    }
                });
                reload.setOnClickListener(v -> pv.reload());
                grab.setOnClickListener(v -> grabPdf());
                d.setOnKeyListener((di, code, ev) -> {
                    if (code == android.view.KeyEvent.KEYCODE_BACK && ev.getAction() == android.view.KeyEvent.ACTION_UP) {
                        if (pv.canGoBack()) {
                            pv.goBack();
                        } else {
                            d.dismiss();
                        }
                        return true;
                    }
                    return code == android.view.KeyEvent.KEYCODE_BACK;
                });
                d.setOnDismissListener(di -> {
                    WebView w = pv;
                    String cu = w != null ? w.getUrl() : null;
                    CookieManager.getInstance().flush();
                    try {
                        if (w != null) {
                            w.onPause();
                            if (w.getParent() != null) {
                                ((ViewGroup) w.getParent()).removeView(w);
                            }
                        }
                    } catch (Exception ignored) {
                        // egal
                    }
                    pd = null;
                    JSObject o = new JSObject();
                    o.put("url", cu == null ? "" : cu);
                    PluginCall pc = portalCall;
                    portalCall = null;
                    if (pc != null) {
                        pc.setKeepAlive(false);
                        getBridge().releaseCall(pc);
                        pc.resolve(o);
                    }
                });
                pv.onResume();
                d.setContentView(root);
                if (d.getWindow() != null && secureOn) {
                    d.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                }
                d.show();
            } catch (Throwable e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    @ActivityCallback
    private void portalFile(PluginCall call, ActivityResult result) {
        ValueCallback<Uri[]> cb = fileCb;
        fileCb = null;
        if (cb == null) {
            return;
        }
        Uri[] res = WebChromeClient.FileChooserParams.parseResult(result.getResultCode(), result.getData());
        cb.onReceiveValue(res);
    }

    // Knopf "PDF": sucht auf der offenen Seite eine angezeigte PDF (Blob, iframe, embed, Link) und speichert sie.
    private void openInBrowser(String u) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(u));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            toastUi("Kein Browser gefunden");
        }
    }

    private static String htmlEsc(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    // Eigene Fehlerseite statt einer leeren weissen Seite
    private void showError(WebView view, String title, String detail) {
        String h = "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'><style>"
                + "body{font-family:sans-serif;background:#f7f5f2;color:#17130f;margin:0;padding:28px 22px;display:flex;flex-direction:column;gap:14px}"
                + "h2{margin:0;font-size:22px}p{margin:0;color:#6f685f;line-height:1.45}code{background:#efebe6;padding:8px 10px;border-radius:10px;display:block;word-break:break-all;color:#17130f;font-size:13px}"
                + "button{border:0;border-radius:14px;padding:14px;font-size:16px;font-weight:700}.p{background:#e8640c;color:#fff}.s{background:#efebe6;color:#17130f}"
                + "</style></head><body><h2>" + htmlEsc(title) + "</h2><p>Fox Lohn konnte das Lohnportal nicht laden.</p><code>" + htmlEsc(detail) + "</code>"
                + "<p>Tipp: Öffne die Adresse einmal im Browser. Klappt es dort auch nicht, ist das Portal evtl. nur im Firmennetz erreichbar oder gerade gestört.</p>"
                + "<button class='p' onclick='FoxLohn.retry()'>Nochmal versuchen</button><button class='s' onclick='FoxLohn.browser()'>Im Browser öffnen</button></body></html>";
        view.loadDataWithBaseURL("about:blank", h, "text/html", "utf-8", null);
    }

    private final Set<String> sslOk = Collections.synchronizedSet(new HashSet<>());

    private static String sslReason(android.net.http.SslError e) {
        switch (e.getPrimaryError()) {
            case android.net.http.SslError.SSL_UNTRUSTED:
                return "Der Aussteller des Zertifikats ist Android unbekannt (oft: Server schickt die Zertifikatskette unvollständig).";
            case android.net.http.SslError.SSL_EXPIRED:
                return "Das Zertifikat ist abgelaufen.";
            case android.net.http.SslError.SSL_IDMISMATCH:
                return "Das Zertifikat gehört zu einer anderen Adresse.";
            case android.net.http.SslError.SSL_NOTYETVALID:
                return "Das Zertifikat ist noch nicht gültig (stimmt die Uhrzeit am Handy?).";
            case android.net.http.SslError.SSL_DATE_INVALID:
                return "Das Datum des Zertifikats ist ungültig (stimmt die Uhrzeit am Handy?).";
            default:
                return "Das Zertifikat wurde abgelehnt.";
        }
    }

    private void grabPdf() {
        if (pv == null) {
            return;
        }
        String js = "(function(){try{"
                + "if(window.__foxLast){window.__foxGrab(window.__foxLast,'');return 'blob';}"
                + "var els=[].slice.call(document.querySelectorAll('iframe,embed,object'));"
                + "for(var i=0;i<els.length;i++){var s=els[i].src||els[i].data||'';if(/^blob:|^data:application\\/pdf|\\.pdf(\\?|#|$)|pdf/i.test(s))return 'url:'+s;}"
                + "var as=[].slice.call(document.querySelectorAll('a[href]'));"
                + "for(var j=as.length-1;j>=0;j--){var h=as[j].href;if(/\\.pdf(\\?|#|$)/i.test(h))return 'url:'+h;}"
                + "if(/\\.pdf(\\?|#|$)/i.test(location.href))return 'url:'+location.href;"
                + "return 'none';}catch(e){return 'none';}})()";
        pv.evaluateJavascript(js, v -> {
            String r = "";
            try {
                r = new org.json.JSONArray("[" + (v == null ? "\"\"" : v) + "]").getString(0);
            } catch (Exception ignored) {
                r = "";
            }
            if (r.startsWith("url:")) {
                String u = r.substring(4);
                if (u.startsWith("blob:") || u.startsWith("data:")) {
                    pv.evaluateJavascript("window.__foxGrab(" + JSObject.quote(u) + ",'')", null);
                } else {
                    download(u, pv.getSettings().getUserAgentString(), null, "application/pdf");
                }
            } else if (!"blob".equals(r)) {
                toastUi("Auf dieser Seite ist keine PDF zu finden. Öffne zuerst eine Abrechnung.");
            }
        });
    }

    private void download(final String u, final String ua, final String cd, final String mime) {
        if (u == null) {
            return;
        }
        final String name = URLUtil.guessFileName(u, cd, mime);
        if (u.startsWith("blob:")) {
            pv.evaluateJavascript("window.__foxGrab(" + JSObject.quote(u) + "," + JSObject.quote(name) + ")", null);
            return;
        }
        if (u.startsWith("data:")) {
            try {
                int c = u.indexOf(',');
                byte[] data = Base64.decode(u.substring(c + 1), Base64.DEFAULT);
                store(data, name, mime, "portal");
            } catch (Exception e) {
                toastUi("Speichern fehlgeschlagen: " + e.getMessage());
            }
            return;
        }
        Long t0 = handledUrls.get(u);
        if (t0 != null && System.currentTimeMillis() - t0 < 60000) {
            return;
        }
        toastUi("Lade " + name + " …");
        if (pv != null) {
            pv.evaluateJavascript("window.__foxFetch?window.__foxFetch(" + JSObject.quote(u) + "," + JSObject.quote(name) + "):FoxLohn.jsFail(" + JSObject.quote(u) + "," + JSObject.quote(name) + ",'')", null);
        } else {
            nativeDownload(u, ua, name, mime, "");
        }
    }

    private final java.util.Map<String, Long> handledUrls = Collections.synchronizedMap(new java.util.HashMap<>());

    private void nativeDownload(final String u, final String ua, final String name, final String mime, final String jsErr) {
        final String ref = pv != null ? pv.getUrl() : null;
        final String agent = ua != null ? ua : (pv != null ? pv.getSettings().getUserAgentString() : null);
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(u).openConnection();
                c.setConnectTimeout(20000);
                c.setReadTimeout(60000);
                c.setInstanceFollowRedirects(true);
                String ck = CookieManager.getInstance().getCookie(u);
                if (ck != null) {
                    c.setRequestProperty("Cookie", ck);
                }
                if (agent != null) {
                    c.setRequestProperty("User-Agent", agent);
                }
                if (ref != null && ref.startsWith("http")) {
                    c.setRequestProperty("Referer", ref);
                }
                c.setRequestProperty("Accept", "application/pdf,*/*");
                int code = c.getResponseCode();
                if (code >= 400) {
                    throw new Exception("Server meldet " + code);
                }
                String ct = c.getContentType();
                String cd2 = c.getHeaderField("Content-Disposition");
                String nm = cd2 != null ? URLUtil.guessFileName(u, cd2, ct) : name;
                byte[] data = readAll(c.getInputStream());
                store(data, nm, ct != null ? ct : mime, "portal");
            } catch (Exception e) {
                toastUi("Download fehlgeschlagen (" + e.getMessage() + "). Öffne die Abrechnung so, dass sie angezeigt wird, und tippe oben auf ↓ PDF.");
            } finally {
                if (c != null) {
                    c.disconnect();
                }
            }
        }).start();
    }

    private static final java.util.regex.Pattern HINT = java.util.regex.Pattern.compile(
            "download|pdf|dokument|document|datei|file|abrechnung|export|print|report|attach|payslip|lohn|entgelt|bescheinigung|archiv|getdoc|stream",
            java.util.regex.Pattern.CASE_INSENSITIVE);
    private static final java.util.regex.Pattern STATIC = java.util.regex.Pattern.compile(
            ".*\\.(js|mjs|css|png|jpe?g|gif|svg|webp|woff2?|ttf|eot|ico|json|map|html?)(\\?.*)?$", java.util.regex.Pattern.CASE_INSENSITIVE);

    private static boolean isPdf(byte[] d) {
        return d != null && d.length > 4 && d[0] == '%' && d[1] == 'P' && d[2] == 'D' && d[3] == 'F';
    }

    // Schneidet Datei-Abrufe (GET) schon beim ersten Mal mit – wichtig bei Download-Links, die nur einmal gelten
    private android.webkit.WebResourceResponse intercept(android.webkit.WebResourceRequest req) {
        try {
            if (!"GET".equalsIgnoreCase(req.getMethod())) {
                return null;
            }
            Uri url = req.getUrl();
            String u = url.toString();
            if (!u.startsWith("https://") && !u.startsWith("http://")) {
                return null;
            }
            String pq = (url.getPath() == null ? "" : url.getPath()) + "?" + (url.getQuery() == null ? "" : url.getQuery());
            if (!HINT.matcher(pq).find() || STATIC.matcher(url.getPath() == null ? "" : url.getPath()).matches()) {
                return null;
            }
            // Nur Seiten- und Rahmen-Aufrufe (Navigation), keine Hintergrund-Abrufe der Web-App – die faengt das Skript ab
            java.util.Map<String, String> rh0 = req.getRequestHeaders();
            String acc = "";
            if (rh0 != null) {
                for (java.util.Map.Entry<String, String> h : rh0.entrySet()) {
                    if ("accept".equalsIgnoreCase(h.getKey())) {
                        acc = h.getValue() == null ? "" : h.getValue().toLowerCase();
                    }
                }
            }
            if (!req.isForMainFrame() && !acc.contains("text/html")) {
                return null;
            }
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setConnectTimeout(20000);
            c.setReadTimeout(60000);
            c.setInstanceFollowRedirects(true);
            java.util.Map<String, String> rh = req.getRequestHeaders();
            if (rh != null) {
                for (java.util.Map.Entry<String, String> h : rh.entrySet()) {
                    if (h.getKey() != null && !h.getKey().equalsIgnoreCase("Accept-Encoding")) {
                        c.setRequestProperty(h.getKey(), h.getValue());
                    }
                }
            }
            String ck = CookieManager.getInstance().getCookie(u);
            if (ck != null) {
                c.setRequestProperty("Cookie", ck);
            }
            int code = c.getResponseCode();
            java.util.List<String> sc = c.getHeaderFields().get("Set-Cookie");
            if (sc != null) {
                for (String v : sc) {
                    CookieManager.getInstance().setCookie(u, v);
                }
            }
            if (code >= 300 && code < 400) {
                c.disconnect();
                return null;
            }
            String ct = c.getContentType();
            String cd = c.getHeaderField("Content-Disposition");
            String ctl = ct == null ? "" : ct.toLowerCase();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in == null) {
                in = new java.io.ByteArrayInputStream(new byte[0]);
            }
            boolean fileLike = code < 400 && (ctl.contains("pdf") || ctl.contains("octet-stream") || (cd != null && cd.toLowerCase().contains("attachment")));
            java.util.Map<String, String> outH = new java.util.HashMap<>();
            for (java.util.Map.Entry<String, java.util.List<String>> h : c.getHeaderFields().entrySet()) {
                String k = h.getKey();
                if (k == null || h.getValue() == null || h.getValue().isEmpty()) {
                    continue;
                }
                String kl = k.toLowerCase();
                if (kl.equals("content-encoding") || kl.equals("content-length") || kl.equals("transfer-encoding") || kl.equals("set-cookie")) {
                    continue;
                }
                outH.put(k, android.text.TextUtils.join(", ", h.getValue()));
            }
            String reason = c.getResponseMessage();
            if (reason == null || reason.trim().isEmpty()) {
                reason = "OK";
            }
            String mime = ct == null ? "application/octet-stream" : ct.split(";")[0].trim();
            String enc = null;
            if (ct != null && ctl.contains("charset=")) {
                enc = ct.substring(ctl.indexOf("charset=") + 8).replace("\"", "").trim();
            }
            if (fileLike) {
                byte[] data = readAll(in);
                if (isPdf(data) || (cd != null && cd.toLowerCase().contains("attachment"))) {
                    handledUrls.put(u, System.currentTimeMillis());
                    try {
                        store(data, URLUtil.guessFileName(u, cd, ct), ct, "portal");
                    } catch (Exception e) {
                        toastUi("Speichern fehlgeschlagen: " + e.getMessage());
                    }
                    if (req.isForMainFrame()) {
                        return new android.webkit.WebResourceResponse("text/plain", "utf-8", 204, "No Content", outH, new java.io.ByteArrayInputStream(new byte[0]));
                    }
                }
                return new android.webkit.WebResourceResponse(mime, enc, code, reason, outH, new java.io.ByteArrayInputStream(data));
            }
            return new android.webkit.WebResourceResponse(mime, enc, code, reason, outH, in);
        } catch (Exception e) {
            return null;
        }
    }

    private static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) {
            bo.write(buf, 0, n);
        }
        in.close();
        return bo.toByteArray();
    }

    private static String sha1(byte[] data) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-1");
        byte[] h = md.digest(data);
        StringBuilder sb = new StringBuilder();
        for (byte b : h) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    private static String cleanName(String n, boolean pdf) {
        String s = n == null ? "" : n.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
        if (s.isEmpty() || s.equals("downloadfile") || s.startsWith("downloadfile.")) {
            s = "Abrechnung";
        }
        if (pdf && !s.toLowerCase().endsWith(".pdf")) {
            s = s.replaceAll("\\.(bin|html?|txt)$", "") + ".pdf";
        }
        if (s.length() > 120) {
            s = s.substring(s.length() - 120);
        }
        return s;
    }

    private boolean copyToDl = true;
    private boolean secureOn = false;
    private final Set<String> known = Collections.synchronizedSet(new HashSet<>());
    private boolean autoOpen = true;
    private final java.util.Map<String, Long> seenAt = Collections.synchronizedMap(new java.util.HashMap<>());
    private String pdfPkg = "com.adobe.reader";

    // Datei ins Archiv legen und der Oberflaeche melden
    private synchronized JSObject store(byte[] data, String name, String mime, String src) throws Exception {
        if (data == null || data.length == 0) {
            throw new Exception("Datei ist leer");
        }
        int k0 = 0;
        while (k0 < data.length && k0 < 200 && (data[k0] == ' ' || data[k0] == '\n' || data[k0] == '\r' || data[k0] == '\t' || (data[k0] & 0xff) == 0xEF || (data[k0] & 0xff) == 0xBB || (data[k0] & 0xff) == 0xBF)) {
            k0++;
        }
        if (k0 < data.length && data[k0] == '<') {
            throw new Exception("Das Portal hat statt einer Datei eine Webseite geschickt. Öffne die Abrechnung im Portal und tippe dann auf ↓ PDF.");
        }
        boolean pdf = data.length > 4 && data[0] == '%' && data[1] == 'P' && data[2] == 'D' && data[3] == 'F';
        String hash = sha1(data);
        String nm = cleanName(name, pdf);
        if ("portal".equals(src) && known.contains(hash)) {
            Long seen = seenAt.get(hash);
            if (seen == null || System.currentTimeMillis() - seen > 60000) {
                toastUi("Schon im Archiv: " + nm);
            }
            seenAt.put(hash, System.currentTimeMillis());
            return null;
        }
        if ("portal".equals(src)) {
            seenAt.put(hash, System.currentTimeMillis());
        }
        File f = new File(dir(), System.currentTimeMillis() + "_" + nm);
        try (FileOutputStream fo = new FileOutputStream(f)) {
            fo.write(data);
        }
        String dl = "";
        lastDlUri = "";
        if (copyToDl && "portal".equals(src)) {
            try {
                dl = saveToDownloads(f, nm, pdf ? "application/pdf" : (mime == null ? "application/octet-stream" : mime));
            } catch (Exception e) {
                dl = "";
            }
        }
        JSObject o = new JSObject();
        o.put("path", f.getAbsolutePath());
        o.put("name", nm);
        o.put("size", data.length);
        o.put("pdf", pdf);
        o.put("hash", hash);
        o.put("src", src);
        o.put("dl", dl);
        o.put("dlUri", dl.isEmpty() ? "" : lastDlUri);
        if ("portal".equals(src)) {
            known.add(hash);
            toastUi("In Fox Lohn gespeichert: " + nm);
            if (autoOpen && pdf) {
                final File ff = f;
                final Activity a = getActivity();
                if (a != null) {
                    a.runOnUiThread(() -> openPdf(ff, pdfPkg, true));
                }
            }
            notifyListeners("saved", o, true);
        }
        return o;
    }

    private String saveToDownloads(File f, String name, String mime) throws Exception {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= 29) {
            ContentResolver cr = ctx.getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Fox Lohn");
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) {
                throw new Exception("Downloads nicht erreichbar");
            }
            try (OutputStream os = cr.openOutputStream(uri); InputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n);
                }
            }
            v.clear();
            v.put(MediaStore.MediaColumns.IS_PENDING, 0);
            cr.update(uri, v, null, null);
            lastDlUri = uri.toString();
            return "Download/Fox Lohn/" + name;
        }
        File d = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Fox Lohn");
        d.mkdirs();
        File out = new File(d, name);
        try (InputStream in = new FileInputStream(f); OutputStream os = new FileOutputStream(out)) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) {
                os.write(buf, 0, n);
            }
        }
        lastDlUri = Uri.fromFile(out).toString();
        return "Download/Fox Lohn/" + name;
    }

    private String lastDlUri = "";

    @PluginMethod
    public void config(PluginCall call) {
        copyToDl = !Boolean.FALSE.equals(call.getBoolean("copyToDl", true));
        secureOn = Boolean.TRUE.equals(call.getBoolean("secure", false));
        autoOpen = !Boolean.FALSE.equals(call.getBoolean("autoOpen", true));
        String pidc = call.getString("pid", null);
        if (pidc != null && !pidc.isEmpty()) {
            curPid = pidc;
        }
        String pk = call.getString("pdfPkg", "com.adobe.reader");
        pdfPkg = pk == null ? "" : pk;
        JSArray k = call.getArray("known");
        if (k != null) {
            known.clear();
            try {
                for (int n = 0; n < k.length(); n++) {
                    known.add(k.getString(n));
                }
            } catch (Exception ignored) {
                // egal
            }
        }
        final Activity a = getActivity();
        if (a != null) {
            a.runOnUiThread(() -> {
                if (secureOn) {
                    a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                } else {
                    a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                }
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void loggedIn(PluginCall call) {
        String u = call.getString("url", "");
        String c = u == null || u.isEmpty() ? null : CookieManager.getInstance().getCookie(u);
        JSObject o = new JSObject();
        o.put("cookies", c != null && !c.isEmpty());
        call.resolve(o);
    }

    @PluginMethod
    public void clearSession(final PluginCall call) {
        final Activity a = getActivity();
        if (a == null) {
            call.reject("keine Ansicht");
            return;
        }
        a.runOnUiThread(() -> {
            try {
                CookieManager.getInstance().removeAllCookies(null);
                CookieManager.getInstance().flush();
                WebStorage.getInstance().deleteAllData();
                if (pv != null) {
                    pv.clearCache(true);
                    pv.clearHistory();
                    pv.destroy();
                    pv = null;
                }
                pvStart = "";
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    // ---------------- Archiv ----------------

    @PluginMethod
    public void readFile(final PluginCall call) {
        final String path = call.getString("path", "");
        new Thread(() -> {
            try {
                File f = inDir(path);
                byte[] data = readAll(new FileInputStream(f));
                JSObject o = new JSObject();
                o.put("data", Base64.encodeToString(data, Base64.NO_WRAP));
                call.resolve(o);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    @PluginMethod
    public void deleteFile(PluginCall call) {
        try {
            File f = inDir(call.getString("path", ""));
            if (f.exists()) {
                f.delete();
            }
            boolean dlGone = false;
            String du = call.getString("dlUri", "");
            if (du != null && !du.isEmpty()) {
                try {
                    if (du.startsWith("content://")) {
                        dlGone = getContext().getContentResolver().delete(Uri.parse(du), null, null) > 0;
                    } else if (du.startsWith("file://")) {
                        File df = new File(Uri.parse(du).getPath());
                        dlGone = df.getCanonicalPath().contains("/Fox Lohn/") && df.delete();
                    }
                } catch (Exception ignored) {
                    // Kopie gehoert der App nicht mehr (z. B. nach Neuinstallation)
                }
            }
            JSObject o = new JSObject();
            o.put("dlGone", dlGone);
            call.resolve(o);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void listFiles(PluginCall call) {
        JSArray arr = new JSArray();
        File[] fs = dir().listFiles();
        if (fs != null) {
            for (File f : fs) {
                JSObject o = new JSObject();
                o.put("path", f.getAbsolutePath());
                o.put("size", f.length());
                arr.put(o);
            }
        }
        JSObject r = new JSObject();
        r.put("files", arr);
        call.resolve(r);
    }

    @PluginMethod
    public void copyOut(final PluginCall call) {
        final String path = call.getString("path", "");
        final String name = call.getString("name", "Abrechnung.pdf");
        new Thread(() -> {
            try {
                File f = inDir(path);
                String where;
                String du;
                synchronized (LohnPlugin.this) {
                    where = saveToDownloads(f, cleanName(name, true), "application/pdf");
                    du = lastDlUri;
                }
                JSObject o = new JSObject();
                o.put("dl", where);
                o.put("dlUri", du);
                call.resolve(o);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    private Uri shareUri(File f) {
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".foxupdate", f);
    }

    // PDF oeffnen: zuerst in der gewuenschten App (Adobe Acrobat), sonst Auswahl
    private String lastOpenErr = "";

    private String openPdf(File f, String pkg, boolean fallback) {
        return openPdf(f, pkg, fallback, "");
    }

    private String openPdf(File f, String pkg, boolean fallback, String pw) {
        Context ctx = getContext();
        Uri uri = shareUri(f);
        lastOpenErr = "";
        if (pkg != null && !pkg.isEmpty()) {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/pdf");
                if ("de.foxpdf.app".equals(pkg)) {
                    // eigene App: direkt und gezielt starten
                    i.setClassName(pkg, pkg + ".MainActivity");
                    if (pw != null && !pw.isEmpty()) {
                        // PDF-Kennwort mitgeben, damit Fox PDF nicht fragen muss
                        i.putExtra("de.foxpdf.PASSWORD", pw);
                    }
                    i.putExtra("de.foxpdf.FROM", "de.foxlohn.app");
                } else {
                    i.setPackage(pkg);
                }
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                if (getActivity() != null) {
                    getActivity().startActivity(i);
                } else {
                    ctx.startActivity(i);
                }
                return "app";
            } catch (Exception e) {
                lastOpenErr = e.getClass().getSimpleName() + (e.getMessage() != null ? ": " + e.getMessage() : "");
                if (!fallback) {
                    return "missing";
                }
            }
        }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/pdf");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            Intent ch = Intent.createChooser(i, "PDF öffnen mit");
            ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            ctx.startActivity(ch);
            return "chooser";
        } catch (Exception e) {
            return "none";
        }
    }

    @PluginMethod
    public void openWith(PluginCall call) {
        try {
            File f = inDir(call.getString("path", ""));
            String pkg = call.getString("pkg", "");
            boolean fb = !Boolean.FALSE.equals(call.getBoolean("fallback", true));
            String r = openPdf(f, pkg, fb, call.getString("pw", ""));
            if ("none".equals(r)) {
                call.reject("Keine App zum Öffnen von PDFs gefunden");
                return;
            }
            JSObject o = new JSObject();
            o.put("result", r);
            o.put("err", lastOpenErr);
            call.resolve(o);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    // Zwei Abrechnungen an Fox PDF zum Vergleichen geben
    @PluginMethod
    public void openCompare(PluginCall call) {
        try {
            org.json.JSONArray l = call.getArray("paths", new com.getcapacitor.JSArray());
            java.util.ArrayList<Uri> uris = new java.util.ArrayList<>();
            for (int k = 0; k < l.length(); k++) {
                uris.add(shareUri(inDir(l.getString(k))));
            }
            // Dateien mit lesbarem Namen: [{path oder data, name}]
            org.json.JSONArray items = call.getArray("items", new com.getcapacitor.JSArray());
            if (items.length() > 0) {
                File d = new File(getContext().getCacheDir(), "foxpdf");
                File[] old = d.listFiles();
                if (old != null) {
                    for (File o : old) {
                        o.delete();
                    }
                }
                d.mkdirs();
                for (int k = 0; k < items.length(); k++) {
                    org.json.JSONObject it = items.getJSONObject(k);
                    String nm = it.optString("name", "Datei" + k + ".pdf").replaceAll("[\\/:*?\"<>|]+", "_");
                    File out = new File(d, nm);
                    if (it.has("path")) {
                        try (java.io.InputStream in = new java.io.FileInputStream(inDir(it.getString("path"))); java.io.OutputStream os = new java.io.FileOutputStream(out)) {
                            byte[] buf = new byte[65536];
                            int n;
                            while ((n = in.read(buf)) > 0) {
                                os.write(buf, 0, n);
                            }
                        }
                    } else {
                        try (java.io.OutputStream os = new java.io.FileOutputStream(out)) {
                            os.write(android.util.Base64.decode(it.getString("data"), android.util.Base64.DEFAULT));
                        }
                    }
                    uris.add(shareUri(out));
                }
            }
            String mode = call.getString("mode", "compare");
            if (uris.size() < ("compare".equals(mode) ? 2 : 1)) {
                call.reject("compare".equals(mode) ? "Zwei Dateien nötig" : "Keine Dateien");
                return;
            }
            Intent i = new Intent(Intent.ACTION_SEND_MULTIPLE);
            i.setType("application/pdf");
            i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            android.content.ClipData cd = android.content.ClipData.newRawUri("", uris.get(0));
            for (int k = 1; k < uris.size(); k++) {
                cd.addItem(new android.content.ClipData.Item(uris.get(k)));
            }
            i.setClipData(cd);
            i.setClassName("de.foxpdf.app", "de.foxpdf.app.MainActivity");
            i.putExtra("de.foxpdf.MODE", mode);
            String year = call.getString("year", "");
            if (year != null && !year.isEmpty()) {
                i.putExtra("de.foxpdf.YEAR", year);
            }
            i.putExtra("de.foxpdf.FROM", "de.foxlohn.app");
            String pw = call.getString("pw", "");
            if (pw != null && !pw.isEmpty()) {
                i.putExtra("de.foxpdf.PASSWORD", pw);
            }
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getActivity().startActivity(i);
            } catch (android.content.ActivityNotFoundException e) {
                JSObject o = new JSObject();
                o.put("result", "missing");
                o.put("err", "Fox PDF nicht gefunden oder zu alt");
                call.resolve(o);
                return;
            }
            JSObject o = new JSObject();
            o.put("result", "app");
            call.resolve(o);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void share(PluginCall call) {
        try {
            File f = inDir(call.getString("path", ""));
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("application/pdf");
            i.putExtra(Intent.EXTRA_STREAM, shareUri(f));
            String sub = call.getString("title", "");
            if (sub != null && !sub.isEmpty()) {
                i.putExtra(Intent.EXTRA_SUBJECT, sub);
            }
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent ch = Intent.createChooser(i, "Abrechnung teilen");
            ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getContext().startActivity(ch);
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    // Vorhandene PDFs vom Handy ins Archiv holen
    @PluginMethod
    public void importPdf(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/pdf");
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        startActivityForResult(call, i, "importDone");
    }

    @ActivityCallback
    private void importDone(final PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        final Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null) {
            JSObject o = new JSObject();
            o.put("files", new JSArray());
            call.resolve(o);
            return;
        }
        new Thread(() -> {
            JSArray arr = new JSArray();
            ContentResolver cr = getContext().getContentResolver();
            java.util.List<Uri> uris = new java.util.ArrayList<>();
            if (data.getClipData() != null) {
                for (int k = 0; k < data.getClipData().getItemCount(); k++) {
                    uris.add(data.getClipData().getItemAt(k).getUri());
                }
            } else if (data.getData() != null) {
                uris.add(data.getData());
            }
            for (Uri u : uris) {
                try {
                    String nm = "Abrechnung.pdf";
                    try (Cursor c = cr.query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                        if (c != null && c.moveToFirst()) {
                            nm = c.getString(0);
                        }
                    }
                    byte[] b = readAll(cr.openInputStream(u));
                    arr.put(store(b, nm, "application/pdf", "import"));
                } catch (Exception e) {
                    // Datei ueberspringen
                }
            }
            JSObject o = new JSObject();
            o.put("files", arr);
            call.resolve(o);
        }).start();
    }

    // ---------------- Anmeldedaten (verschluesselt im Android-Schluesselspeicher) ----------------

    private long lastSubmit = 0;
    private String curPid = "p1";

    // Schluessel je Person: Person 1 behaelt die alten Namen
    private static String pk(String name, String pid) {
        return pid == null || pid.isEmpty() || "p1".equals(pid) ? name : name + "_" + pid;
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences("foxlohn_login", Context.MODE_PRIVATE);
    }

    private SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (!ks.containsAlias("foxlohn_login")) {
            KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            kg.init(new KeyGenParameterSpec.Builder("foxlohn_login", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build());
            kg.generateKey();
        }
        return ((KeyStore.SecretKeyEntry) ks.getEntry("foxlohn_login", null)).getSecretKey();
    }

    private String enc(String plain) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
    }

    private String dec(String s) {
        try {
            if (s == null || !s.contains(":")) {
                return "";
            }
            String[] p = s.split(":", 2);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            return new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    @PluginMethod
    public void saveLogin(PluginCall call) {
        if (Build.VERSION.SDK_INT < 23) {
            call.reject("Dein Android ist zu alt für sicheres Speichern");
            return;
        }
        try {
            String user = call.getString("user", "");
            String pass = call.getString("pass", null);
            String pid = call.getString("pid", curPid);
            boolean auto = !Boolean.FALSE.equals(call.getBoolean("auto", true));
            SharedPreferences.Editor e = prefs().edit();
            e.putString(pk("u", pid), enc(user == null ? "" : user));
            if (pass != null && !pass.isEmpty()) {
                e.putString(pk("p", pid), enc(pass));
            }
            e.putBoolean(pk("auto", pid), auto);
            e.apply();
            lastSubmit = 0;
            call.resolve();
        } catch (Exception ex) {
            call.reject("Speichern fehlgeschlagen: " + ex.getMessage());
        }
    }

    @PluginMethod
    public void getLogin(PluginCall call) {
        SharedPreferences sp = prefs();
        String pid = call.getString("pid", curPid);
        JSObject o = new JSObject();
        o.put("user", dec(sp.getString(pk("u", pid), null)));
        o.put("hasPass", !dec(sp.getString(pk("p", pid), null)).isEmpty());
        o.put("auto", sp.getBoolean(pk("auto", pid), true));
        call.resolve(o);
    }

    @PluginMethod
    public void savePdfPass(PluginCall call) {
        if (Build.VERSION.SDK_INT < 23) {
            call.reject("Dein Android ist zu alt für sicheres Speichern");
            return;
        }
        try {
            String pw = call.getString("pass", "");
            String pid = call.getString("pid", curPid);
            if (pw == null || pw.isEmpty()) {
                prefs().edit().remove(pk("pp", pid)).apply();
            } else {
                prefs().edit().putString(pk("pp", pid), enc(pw)).apply();
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Speichern fehlgeschlagen: " + e.getMessage());
        }
    }

    @PluginMethod
    public void getPdfPass(PluginCall call) {
        JSObject o = new JSObject();
        o.put("pass", dec(prefs().getString(pk("pp", call.getString("pid", curPid)), null)));
        call.resolve(o);
    }

    @PluginMethod
    public void clearLogin(PluginCall call) {
        String pid = call.getString("pid", curPid);
        prefs().edit().remove(pk("u", pid)).remove(pk("p", pid)).remove(pk("auto", pid)).apply();
        call.resolve();
    }

    // Traegt Benutzername und Passwort ins Anmeldeformular ein – nur auf der Seite des eingestellten Portals
    private void fillLogin(WebView view, String url) {
        try {
            String host = Uri.parse(url).getHost();
            String start = Uri.parse(pvStart).getHost();
            if (host == null || start == null || !host.equalsIgnoreCase(start)) {
                return;
            }
            SharedPreferences sp = prefs();
            String user = dec(sp.getString(pk("u", curPid), null));
            String pass = dec(sp.getString(pk("p", curPid), null));
            if (pass.isEmpty()) {
                return;
            }
            boolean auto = sp.getBoolean(pk("auto", curPid), true) && System.currentTimeMillis() - lastSubmit > 25000;
            String js = "(function(U,P,AUTO){if(window.__foxFill)return;window.__foxFill=1;var tries=0;"
                    + "function vis(e){return !!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);}"
                    + "function setV(e,v){try{var d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(e,v);}catch(x){e.value=v;}"
                    + "e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}"
                    + "function run(){var pw=[].slice.call(document.querySelectorAll('input[type=password]')).filter(vis)[0];"
                    + "if(!pw){if(++tries<40)setTimeout(run,500);else window.__foxFill=0;return;}"
                    + "var ins=[].slice.call(document.querySelectorAll('input')).filter(function(i){return vis(i)&&/^(text|email|tel|)$/i.test(i.type||'')&&!/search|such/i.test((i.name||'')+(i.id||''));});"
                    + "var us=null;for(var i=0;i<ins.length;i++){if(ins[i].compareDocumentPosition(pw)&Node.DOCUMENT_POSITION_FOLLOWING)us=ins[i];}"
                    + "if(us&&U)setV(us,U);setV(pw,P);if(!AUTO)return;"
                    + "setTimeout(function(){var f=pw.form,r=f||document;"
                    + "var b=r.querySelector('button[type=submit],input[type=submit]')||[].slice.call(r.querySelectorAll('button,input[type=button],a')).filter(function(x){return vis(x)&&/anmeld|login|log in|einlog|sign in|weiter/i.test((x.textContent||'')+(x.value||''));})[0];"
                    + "FoxLohn.submitted();"
                    + "if(b)b.click();else if(f){if(f.requestSubmit)f.requestSubmit();else f.submit();}"
                    + "else pw.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,bubbles:true}));"
                    + "setTimeout(function(){window.__foxFill=0;},3000);},500);}"
                    + "run();})(" + JSObject.quote(user) + "," + JSObject.quote(pass) + "," + auto + ");";
            view.evaluateJavascript(js, null);
        } catch (Exception ignored) {
            // ohne gespeicherte Daten einfach normal weiter
        }
    }

    // ---------------- Erinnerung, Widget, Start aus Mitteilung ----------------

    @PluginMethod
    public void setReminder(PluginCall call) {
        Context c = getContext();
        SharedPreferences.Editor e = FoxReceiver.prefs(c).edit();
        e.putBoolean("on", Boolean.TRUE.equals(call.getBoolean("on", false)));
        Integer d = call.getInt("day", 31);
        Integer h = call.getInt("hour", 18);
        e.putInt("day", d == null ? 31 : Math.max(1, Math.min(31, d)));
        e.putInt("hour", h == null ? 18 : Math.max(0, Math.min(23, h)));
        e.commit();
        long t = FoxReceiver.schedule(c);
        JSObject o = new JSObject();
        o.put("next", t);
        call.resolve(o);
    }

    @PluginMethod
    public void testReminder(PluginCall call) {
        FoxReceiver.show(getContext(), "So sieht die Erinnerung aus", "Tippe hier – Fox Lohn öffnet das Lohnportal.");
        call.resolve();
    }

    @PluginMethod
    public void notifyState(PluginCall call) {
        JSObject o = new JSObject();
        o.put("enabled", androidx.core.app.NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(o);
    }

    @PluginMethod
    public void askNotify(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getActivity() != null
                && ContextCompat.checkSelfPermission(getContext(), "android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            androidx.core.app.ActivityCompat.requestPermissions(getActivity(), new String[]{"android.permission.POST_NOTIFICATIONS"}, 4712);
        }
        call.resolve();
    }

    @PluginMethod
    public void updateWidget(PluginCall call) {
        getContext().getSharedPreferences("foxlohn_widget", Context.MODE_PRIVATE).edit()
                .putString("title", call.getString("title", "Fox Lohn"))
                .putString("value", call.getString("value", "–"))
                .putString("sub", call.getString("sub", ""))
                .apply();
        try {
            FoxWidget.refresh(getContext());
        } catch (Exception ignored) {
            // kein Widget auf dem Startbildschirm
        }
        call.resolve();
    }

    @PluginMethod
    public void getLaunch(PluginCall call) {
        JSObject o = new JSObject();
        String a = "";
        Activity act = getActivity();
        if (act != null && act.getIntent() != null) {
            String x = act.getIntent().getStringExtra("foxAction");
            if (x != null) {
                a = x;
                act.getIntent().removeExtra("foxAction");
            }
        }
        o.put("action", a);
        call.resolve(o);
    }

    // ---------------- Geteilte PDFs annehmen (z. B. aus Fox PDF zurueck ins Archiv) ----------------
    @Override
    public void load() {
        Activity a = getActivity();
        if (a != null) {
            takeShared(a.getIntent());
        }
    }

    private void takeShared(Intent i) {
        if (i == null) {
            return;
        }
        String act = i.getAction();
        final java.util.List<Uri> uris = new java.util.ArrayList<>();
        try {
            if (Intent.ACTION_SEND.equals(act)) {
                Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) {
                    uris.add(u);
                }
            } else if (Intent.ACTION_SEND_MULTIPLE.equals(act)) {
                java.util.ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (l != null) {
                    uris.addAll(l);
                }
            }
        } catch (Exception e) {
            // ignorieren
        }
        if (uris.isEmpty()) {
            return;
        }
        i.setAction(Intent.ACTION_MAIN); // nur einmal verarbeiten
        new Thread(() -> {
            JSArray arr = new JSArray();
            ContentResolver cr = getContext().getContentResolver();
            for (Uri u : uris) {
                try {
                    String nm = "Abrechnung.pdf";
                    try (Cursor c = cr.query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                        if (c != null && c.moveToFirst() && !c.isNull(0)) {
                            nm = c.getString(0);
                        }
                    } catch (Exception e) {
                        // Name bleibt Standard
                    }
                    byte[] b = readAll(cr.openInputStream(u));
                    arr.put(store(b, nm, "application/pdf", "share"));
                } catch (Exception e) {
                    toastUi("Datei konnte nicht übernommen werden");
                }
            }
            if (arr.length() > 0) {
                JSObject o = new JSObject();
                o.put("files", arr);
                notifyListeners("shared", o, true);
            }
        }).start();
    }

    // Ist eine App installiert? (z. B. Fox PDF, Adobe Acrobat)
    @PluginMethod
    public void hasApp(PluginCall call) {
        boolean ok = false;
        try {
            getContext().getPackageManager().getPackageInfo(call.getString("pkg", ""), 0);
            ok = true;
        } catch (Exception e) {
            // nicht installiert
        }
        JSObject o = new JSObject();
        o.put("ok", ok);
        call.resolve(o);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        takeShared(intent);
        if (intent != null) {
            String x = intent.getStringExtra("foxAction");
            if (x != null) {
                intent.removeExtra("foxAction");
                JSObject o = new JSObject();
                o.put("action", x);
                notifyListeners("launch", o, true);
            }
        }
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
            String sub = call.getString("subject", "");
            if (sub != null && !sub.isEmpty()) {
                i.putExtra(Intent.EXTRA_SUBJECT, sub);
            }
            Intent ch = Intent.createChooser(i, "Senden an");
            ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(ch);
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void mailTo(PluginCall call) {
        try {
            String to = call.getString("to", "");
            Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:" + Uri.encode(to == null ? "" : to)));
            i.putExtra(Intent.EXTRA_SUBJECT, call.getString("subject", ""));
            i.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Keine Mail-App gefunden");
        }
    }

    // ---------------- Export / Import (Steuerberater-Paket, Sicherung) ----------------

    @PluginMethod
    public void exportFile(final PluginCall call) {
        final String name = cleanName(call.getString("name", "Fox Lohn.zip"), false);
        final String data = call.getString("data", "");
        final String mime = call.getString("mime", "application/zip");
        final boolean share = Boolean.TRUE.equals(call.getBoolean("share", false));
        final boolean toDl = !Boolean.FALSE.equals(call.getBoolean("toDl", true));
        new Thread(() -> {
            try {
                File d = new File(getContext().getFilesDir(), "export");
                d.mkdirs();
                File[] old = d.listFiles();
                if (old != null) {
                    for (File f : old) {
                        if (System.currentTimeMillis() - f.lastModified() > 3600000L) {
                            f.delete();
                        }
                    }
                }
                File f = new File(d, name);
                try (FileOutputStream fo = new FileOutputStream(f)) {
                    fo.write(Base64.decode(data, Base64.DEFAULT));
                }
                String where = "";
                if (toDl) {
                    synchronized (LohnPlugin.this) {
                        where = saveToDownloads(f, name, mime);
                    }
                }
                if (share) {
                    Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".foxupdate", f);
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType(mime);
                    i.putExtra(Intent.EXTRA_STREAM, u);
                    i.putExtra(Intent.EXTRA_SUBJECT, name.replaceAll("\\.[a-z]+$", ""));
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    Intent ch = Intent.createChooser(i, "Senden an");
                    ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    getContext().startActivity(ch);
                }
                JSObject o = new JSObject();
                o.put("dl", where);
                o.put("size", f.length());
                call.resolve(o);
            } catch (Exception e) {
                call.reject("Export fehlgeschlagen: " + e.getMessage());
            }
        }).start();
    }

    /** Alte Sicherungen ohne Passwort im Download-Ordner zählen oder (del) löschen. Sieht nur eigene Dateien. */
    @PluginMethod
    public void oldBackups(final PluginCall call) {
        final boolean del = Boolean.TRUE.equals(call.getBoolean("del", false));
        final java.util.regex.Pattern re = java.util.regex.Pattern.compile("Fox Lohn Sicherung \\d{4}-\\d\\d-\\d\\d( \\(\\d+\\))?\\.zip");
        new Thread(() -> {
            try {
                int n = 0;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentResolver cr = getContext().getContentResolver();
                    Uri base = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                    try (Cursor c = cr.query(base, new String[]{MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME},
                            MediaStore.MediaColumns.RELATIVE_PATH + " LIKE ?", new String[]{Environment.DIRECTORY_DOWNLOADS + "/Fox Lohn/%"}, null)) {
                        while (c != null && c.moveToNext()) {
                            String nm = c.getString(1);
                            if (nm == null || !re.matcher(nm).matches()) continue;
                            if (!del || cr.delete(android.content.ContentUris.withAppendedId(base, c.getLong(0)), null, null) > 0) n++;
                        }
                    }
                } else {
                    File[] l = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Fox Lohn").listFiles();
                    if (l != null) for (File f : l) if (re.matcher(f.getName()).matches() && (!del || f.delete())) n++;
                }
                JSObject o = new JSObject();
                o.put("n", n);
                call.resolve(o);
            } catch (Exception e) {
                call.reject("Nicht möglich: " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void pickFile(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(call.getString("mime", "*/*"));
        startActivityForResult(call, i, "pickDone");
    }

    @ActivityCallback
    private void pickDone(final PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        final Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            JSObject o = new JSObject();
            o.put("data", "");
            call.resolve(o);
            return;
        }
        new Thread(() -> {
            try {
                ContentResolver cr = getContext().getContentResolver();
                Uri u = data.getData();
                String nm = "Datei";
                try (Cursor c = cr.query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst()) {
                        nm = c.getString(0);
                    }
                }
                byte[] b = readAll(cr.openInputStream(u));
                JSObject o = new JSObject();
                o.put("name", nm);
                o.put("data", Base64.encodeToString(b, Base64.NO_WRAP));
                call.resolve(o);
            } catch (Exception e) {
                call.reject("Datei konnte nicht gelesen werden: " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void storeBytes(final PluginCall call) {
        final String name = call.getString("name", "Abrechnung.pdf");
        final String data = call.getString("data", "");
        new Thread(() -> {
            try {
                call.resolve(store(Base64.decode(data, Base64.DEFAULT), name, "application/pdf", "import"));
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    // ---------------- App-Sperre ----------------

    @PluginMethod
    public void canLock(PluginCall call) {
        int auth = Build.VERSION.SDK_INT >= 30
                ? BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL
                : BiometricManager.Authenticators.BIOMETRIC_WEAK;
        int r = BiometricManager.from(getContext()).canAuthenticate(auth);
        JSObject o = new JSObject();
        o.put("ok", r == BiometricManager.BIOMETRIC_SUCCESS || Build.VERSION.SDK_INT < 30);
        call.resolve(o);
    }

    @PluginMethod
    public void unlock(final PluginCall call) {
        final Activity a = getActivity();
        if (!(a instanceof FragmentActivity)) {
            call.reject("nicht möglich");
            return;
        }
        a.runOnUiThread(() -> {
            try {
                BiometricPrompt bp = new BiometricPrompt((FragmentActivity) a, ContextCompat.getMainExecutor(a),
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                                JSObject o = new JSObject();
                                o.put("ok", true);
                                call.resolve(o);
                            }

                            @Override
                            public void onAuthenticationError(int code, CharSequence msg) {
                                call.reject(String.valueOf(msg), String.valueOf(code));
                            }
                        });
                BiometricPrompt.PromptInfo.Builder b = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle("Fox Lohn entsperren")
                        .setSubtitle("Fingerabdruck, Gesicht oder Bildschirmsperre");
                if (Build.VERSION.SDK_INT >= 30) {
                    b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL);
                } else {
                    b.setDeviceCredentialAllowed(true);
                }
                bp.authenticate(b.build());
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }
}
