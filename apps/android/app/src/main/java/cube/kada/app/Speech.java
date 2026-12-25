package cube.kada.app;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;

/** 放老师录好的声音；没有录过的话，用设备自带的中文声音念。默认的朗读引擎不会中文，就换设备上别的引擎试试 */
final class Speech {
    interface Ears { void spoken(int id); void voice(boolean ok); }
    private final Context context;
    private final Ears ears;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Deque<String> others = new ArrayDeque<>();
    private TextToSpeech tts;
    private volatile boolean ready;
    private boolean asked;
    private MediaPlayer player;
    private int playing;

    Speech(Context c, Ears e) { context = c.getApplicationContext(); ears = e; start(null); }
    boolean ready() { return ready; }

    private void start(String engine) {
        final TextToSpeech[] mine = new TextToSpeech[1];
        // 引擎可能马上就回话，先让构造完成
        TextToSpeech.OnInitListener done = status -> main.post(() -> opened(mine[0], status, engine));
        mine[0] = engine == null ? new TextToSpeech(context, done) : new TextToSpeech(context, done, engine);
        tts = mine[0];
    }
    private void opened(TextToSpeech t, int status, String engine) {
        if (t != tts) return;
        if (!asked) { asked = true; try { for (TextToSpeech.EngineInfo e : t.getEngines()) if (!e.name.equals(t.getDefaultEngine())) others.add(e.name); } catch (RuntimeException x) { /* 没有别的引擎 */ } }
        if (status == TextToSpeech.SUCCESS && chinese(t)) {
            t.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            t.setPitch(1.05f);
            t.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { ears.spoken(Integer.parseInt(id)); }
                @Override public void onError(String id) { ears.spoken(Integer.parseInt(id)); }
                @Override public void onStop(String id, boolean interrupted) { ears.spoken(Integer.parseInt(id)); }
            });
            ready = true; ears.voice(true); return;
        }
        t.shutdown(); tts = null;
        String next = others.poll(); if (next != null) start(next); else ears.voice(false);
    }
    private static boolean chinese(TextToSpeech t) {
        for (Locale l : new Locale[]{Locale.SIMPLIFIED_CHINESE, Locale.CHINESE}) {
            int r; try { r = t.setLanguage(l); } catch (RuntimeException e) { return false; }
            if (r < TextToSpeech.LANG_AVAILABLE) continue;
            // 不联网也能说的那一个优先
            try {
                Voice best = null;
                for (Voice v : t.getVoices()) if ("zh".equals(v.getLocale().getLanguage()) && !"HK".equals(v.getLocale().getCountry()) && !"TW".equals(v.getLocale().getCountry()) && !v.isNetworkConnectionRequired() && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) && (best == null || v.getQuality() > best.getQuality())) best = v;
                if (best != null) t.setVoice(best);
            } catch (RuntimeException e) { /* 有的引擎不列声音，用默认的 */ }
            return true;
        }
        return false;
    }
    /** 一包里有很多句，从 off 开始的 len 个字节是这一句 */
    void play(int id, String pack, int off, int len) {
        hush();
        MediaPlayer p = new MediaPlayer(); player = p; playing = id;
        try (AssetFileDescriptor f = context.getAssets().openFd("voice/" + pack + ".mp3")) {
            p.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            p.setDataSource(f.getFileDescriptor(), f.getStartOffset() + off, len);
            p.setOnCompletionListener(x -> { if (x == player) stop(); });
            p.setOnErrorListener((x, a, b) -> { if (x == player) stop(); return true; });
            p.setOnPreparedListener(x -> { if (x == player) x.start(); });
            p.prepareAsync();
        } catch (IOException | RuntimeException e) { stop(); }
    }
    private void stop() { MediaPlayer p = player; if (p == null) return; player = null; try { p.release(); } catch (RuntimeException e) { /* 已经放掉了 */ } ears.spoken(playing); }
    void say(int id, String text, float rate) {
        hush();
        if (!ready || tts == null) { ears.spoken(id); return; }
        tts.setSpeechRate(rate);
        if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, String.valueOf(id)) != TextToSpeech.SUCCESS) ears.spoken(id);
    }
    void hush() { stop(); if (tts != null && ready) tts.stop(); }
    void close() { stop(); ready = false; if (tts != null) { tts.shutdown(); tts = null; } }
}
