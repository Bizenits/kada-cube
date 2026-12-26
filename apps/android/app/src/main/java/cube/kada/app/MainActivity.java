package cube.kada.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.graphics.Insets;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.Locale;

/** 应用的外壳：把打包在里面的网页铺满屏幕，再接上朗读、震动、返回键和进度。全程不联网 */
public class MainActivity extends Activity {
    private static final String HOST = "kada.localhost", HOME = "https://" + HOST + "/index.html";
    /** 比这更旧的画不出来 */
    private static final int OLDEST = 84;
    private WebView web;
    private Speech speech;
    /** 网页画好以前，盖在上面的启动画面 */
    private View cover;
    private long born;
    private String edges = "";
    /** 正在上课；画面被系统关掉重开时，回到那一页 */
    private volatile boolean held;
    private boolean again;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        again = state != null && state.getBoolean("held");
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        if (tooOld()) { explain(); return; }
        speech = new Speech(this, new Speech.Ears() {
            @Override public void spoken(int id) { tell("spoken(" + id + ")"); }
            @Override public void voice(boolean ok) { tell("voice(" + ok + ")"); }
        });
        open();
    }

    private static boolean tooOld() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        try { return p != null && Integer.parseInt(p.versionName.split("\\.")[0]) < OLDEST; } catch (RuntimeException e) { return false; }
    }
    private void explain() {
        TextView t = new TextView(this);
        t.setText(R.string.too_old); t.setTextSize(22); t.setGravity(Gravity.CENTER); t.setPadding(64, 64, 64, 64); t.setBackgroundColor(0xffffffff); t.setTextColor(0xff1d2740);
        setContentView(t);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void open() {
        web = new WebView(this);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setGeolocationEnabled(false); s.setSaveFormData(false);
        s.setSupportZoom(false); s.setTextZoom(100); s.setUseWideViewPort(true);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false); web.setHorizontalScrollBarEnabled(false);
        web.setLongClickable(false); web.setOnLongClickListener(v -> true); web.setHapticFeedbackEnabled(true);
        web.setBackgroundColor(0xffffffff);
        web.addJavascriptInterface(new Bridge(), "KadaAndroid");
        web.setWebViewClient(new WebViewClient() {
            /** 只给打包在里面的文件，别的地址一律不去 */
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl(); String path = u.getPath();
                if (HOST.equals(u.getHost()) && ("/index.html".equals(path) || "/".equals(path))) {
                    try { return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html")); } catch (IOException e) { /* 往下走 */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "None", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
            @Override public void onPageFinished(WebView v, String url) { edges = ""; v.requestApplyInsets(); if (again) { again = false; tell("again()"); } }
            /** 画面那一半崩了，就重开。进度都存着 */
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { ((FrameLayout) v.getParent()).removeView(v); v.destroy(); web = null; again = held; open(); return true; }
        });
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xffffffff);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        root.setOnApplyWindowInsetsListener((v, in) -> { fit(in); return in; });
        cover = new View(this); cover.setBackgroundResource(R.drawable.launch);
        root.addView(cover, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        root.postDelayed(this::uncover, 20000);
        web.loadUrl(HOME); born = android.os.SystemClock.uptimeMillis();
    }
    private void uncover() { final View c = cover; cover = null; if (c != null) android.util.Log.i("kada", "first page " + (android.os.SystemClock.uptimeMillis() - born) + " ms"); if (c != null) c.animate().alpha(0).setDuration(200).withEndAction(() -> ((FrameLayout) c.getParent()).removeView(c)); }
    /** 刘海、圆角和系统栏占掉的地方，告诉网页让开 */
    private void fit(WindowInsets in) {
        float d = getResources().getDisplayMetrics().density; int t, r, b, l;
        if (Build.VERSION.SDK_INT >= 30) { Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); t = i.top; r = i.right; b = i.bottom; l = i.left; }
        else if (Build.VERSION.SDK_INT >= 28 && in.getDisplayCutout() != null) { t = in.getDisplayCutout().getSafeInsetTop(); r = in.getDisplayCutout().getSafeInsetRight(); b = in.getDisplayCutout().getSafeInsetBottom(); l = in.getDisplayCutout().getSafeInsetLeft(); }
        else t = r = b = l = 0;
        String now = String.format(Locale.US, "edges(%.1f,%.1f,%.1f,%.1f)", t / d, r / d, b / d, l / d);
        if (!now.equals(edges)) { edges = now; tell(now); }
    }
    private void tell(String what) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.kada&&kada." + what, null); }); }

    /** 收起系统栏，孩子不容易误触出去 */
    @SuppressWarnings("deprecation")
    private void full() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController(); if (c == null) return;
            c.hide(WindowInsets.Type.systemBars()); c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) full(); }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); out.putBoolean("held", held); }
    @Override protected void onPause() { if (web != null) { web.evaluateJavascript("window.kada&&kada.rest()", null); web.onPause(); } if (speech != null) speech.hush(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) { web.onResume(); tell("wake()"); } }
    @Override protected void onDestroy() { if (speech != null) speech.close(); if (web != null) { web.destroy(); web = null; } super.onDestroy(); }

    /** 返回键：上课时回课程表，课程表里才离开应用 */
    private void back() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.kada?kada.back():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }

    /** 网页能叫外壳做的事 */
    private final class Bridge {
        @JavascriptInterface public String load() { return getSharedPreferences("kada", Context.MODE_PRIVATE).getString("saved", ""); }
        @JavascriptInterface public void save(String text) { getSharedPreferences("kada", Context.MODE_PRIVATE).edit().putString("saved", text).apply(); }
        @JavascriptInterface public boolean hasVoice() { return speech.ready(); }
        @JavascriptInterface public void speak(int id, String text, double rate) { runOnUiThread(() -> speech.say(id, text, (float) rate)); }
        @JavascriptInterface public void play(int id, String pack, int off, int len) { if (pack.matches("[a-z0-9]+")) runOnUiThread(() -> speech.play(id, pack, off, len)); }
        @JavascriptInterface public void hush() { runOnUiThread(() -> speech.hush()); }
        @JavascriptInterface public void buzz() { runOnUiThread(() -> { if (web != null) web.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP); }); }
        @JavascriptInterface public void awake(boolean on) { runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
        @JavascriptInterface public void hold(boolean on) { held = on; }
        @JavascriptInterface public void ready() { runOnUiThread(() -> { if (web != null) web.postVisualStateCallback(1, new WebView.VisualStateCallback() { @Override public void onComplete(long id) { uncover(); } }); }); }
    }
}
