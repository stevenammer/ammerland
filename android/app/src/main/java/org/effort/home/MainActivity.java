package org.effort.home;

import android.app.AlertDialog;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;

import java.io.File;
import java.util.Locale;
import java.util.Set;

/** A closed local app: no share intake, and no network unless it was built with a home server. Back always asks first. */
public class MainActivity extends BridgeActivity {
    private TextToSpeech voice;
    private boolean voiceReady;
    private View cover;

    /** The opening picture, kept over the page while it loads and paints underneath. */
    private void uncover() {
        if (cover == null) return;
        ((ViewGroup) cover.getParent()).removeView(cover);
        cover = null;
    }

    private ListenBridge listener;

    /** Read-aloud never uses a voice that needs the network. */
    private boolean useOfflineVoice() {
        try {
            Set<Voice> all = voice.getVoices();
            if (all == null || all.isEmpty()) return true; // this engine does not list its voices
            if (offline(voice.getVoice())) return true;
            for (Locale wanted : new Locale[] {Locale.US, Locale.ENGLISH}) {
                for (Voice v : all) {
                    boolean matches = wanted.getCountry().isEmpty()
                            ? v.getLocale().getLanguage().equals(wanted.getLanguage()) : v.getLocale().equals(wanted);
                    if (matches && offline(v)) return voice.setVoice(v) == TextToSpeech.SUCCESS;
                }
            }
            return false;
        } catch (RuntimeException e) {
            return false;
        }
    }

    private static boolean offline(Voice v) {
        return v != null && v.getLocale().getLanguage().equals("en") && !v.isNetworkConnectionRequired()
                && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == ListenBridge.REQUEST && listener != null) listener.answered(results);
    }

    /** Tells the page a line finished, so buttons that wait for it reset. */
    private void spoken(String id) {
        runOnUiThread(() -> getBridge().getWebView().evaluateJavascript(
                "window.__spoken && window.__spoken(" + Integer.parseInt(id) + ")", null));
    }

    @Override
    public void onPause() {
        FilmDoor.pause();
        if (voice != null) voice.stop();
        ChannelDoor.lock();
        if (listener != null) listener.cancel();
        super.onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        ChannelDoor.shown();
    }

    @Override
    public void onDestroy() {
        if (voice != null) voice.shutdown();
        if (listener != null) listener.cancel();
        FilmDoor.close();
        super.onDestroy();
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        ChannelDoor.before(this);
        FilmDoor.before(this);
        super.onCreate(savedInstanceState);
        // The same star on the same purple as the system's opening picture, until home says it is
        // painted, and never longer than ten seconds. Covering (not freezing) lets the page paint.
        ImageView star = new ImageView(this);
        star.setImageResource(R.drawable.splash_star);
        int size = (int) (288 * getResources().getDisplayMetrics().density);
        FrameLayout sheet = new FrameLayout(this);
        sheet.setBackgroundColor(getColor(R.color.effort_splash));
        sheet.setClickable(true);
        sheet.addView(star, new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
        addContentView(sheet, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        cover = sheet;
        Handler later = new Handler(Looper.getMainLooper());
        later.postDelayed(this::uncover, 10000);
        getBridge().getWebView().setBackgroundColor(getColor(R.color.effort_splash));
        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void ready() {
                runOnUiThread(() -> getBridge().getWebView().postVisualStateCallback(0, new WebView.VisualStateCallback() {
                    @Override
                    public void onComplete(long requestId) {
                        later.postDelayed(MainActivity.this::uncover, 200);
                    }
                }));
            }
        }, "DeviceSplash");
        // Saves and grown-up settings, kept in private files that backups skip.
        SaveStore saves = new SaveStore(new File(getNoBackupFilesDir(), "saves"));
        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public boolean put(String key, String value) {
                return saves.put(key, value);
            }

            @JavascriptInterface
            public String get(String key) {
                return saves.get(key);
            }

            @JavascriptInterface
            public boolean remove(String key) {
                return saves.remove(key);
            }

            @JavascriptInterface
            public boolean unreadable(String key) {
                return saves.unreadable(key);
            }

            @JavascriptInterface
            public boolean aside(String key) {
                return saves.aside(key);
            }

            @JavascriptInterface
            public String keys() {
                return new JSONArray(saves.keys()).toString();
            }
        }, "DeviceStore");
        // One file with all her saves, for a grown-up to keep somewhere else.
        getBridge().getWebView().addJavascriptInterface(new BackupBridge(this, getBridge().getWebView()), "DeviceBackup");
        ChannelDoor.open(this, saves);
        // Android WebView ignores window.print(), so hand the page to the system print screen.
        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void print() {
                runOnUiThread(() -> {
                    PrintManager manager = (PrintManager) getSystemService(PRINT_SERVICE);
                    manager.print("My EFFORT", getBridge().getWebView().createPrintDocumentAdapter("My EFFORT"),
                            new PrintAttributes.Builder().build());
                });
            }
        }, "DevicePrinter");
        // Android WebView has no speech of its own, so read-aloud uses the tablet's offline voice.
        voice = new TextToSpeech(this, status -> {
            voiceReady = status == TextToSpeech.SUCCESS;
            if (!voiceReady) return;
            voice.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { spoken(id); }
                @Override public void onError(String id) { spoken(id); }
            });
        });
        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public boolean speak(int id, String text, float rate, float pitch) {
                if (!voiceReady || !useOfflineVoice()) return false;
                voice.setSpeechRate(rate);
                voice.setPitch(pitch);
                return voice.speak(text, TextToSpeech.QUEUE_ADD, null, Integer.toString(id)) == TextToSpeech.SUCCESS;
            }

            @JavascriptInterface
            public boolean offline() {
                return voiceReady && useOfflineVoice();
            }

            @JavascriptInterface
            public void stop() {
                if (voice != null) voice.stop();
            }
        }, "DeviceSpeech");
        FilmDoor.open(this, saves);
        // Listening for "How Do I Spell?": the tablet's on-device recognizer only.
        listener = new ListenBridge(this, getBridge().getWebView());
        getBridge().getWebView().addJavascriptInterface(listener, "DeviceListen");
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView view = getBridge().getWebView();
                String url = view.getUrl();
                boolean home = url == null || url.equals("https://localhost/") || url.equals("https://localhost/index.html");
                listener.cancel();
                // Something open in her room closes first; the question is only for leaving.
                view.evaluateJavascript("!!(window.__back && window.__back())", closed -> { if (!"true".equals(closed)) askToLeave(view, home); });
            }

            private void askToLeave(WebView view, boolean home) {
                view.evaluateJavascript("document.documentElement.setAttribute('data-paused','')", null);
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(home ? "Close My EFFORT?" : "Go back home?")
                        .setPositiveButton("Yes", (dialog, which) -> {
                            if (home) finish();
                            else view.loadUrl("https://localhost/index.html");
                        })
                        .setNegativeButton("Stay", null)
                        .setOnDismissListener(dialog -> view.evaluateJavascript("document.documentElement && document.documentElement.removeAttribute('data-paused')", null))
                        .show();
            }
        });
    }
}
