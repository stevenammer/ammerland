package org.effort.home;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.Lifecycle;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;

/**
 * Hears one word for "How Do I Spell?". Only the on-device recognizer is ever made; there is no
 * fallback to the ordinary one. No audio is touched, stored or sent: the page gets text guesses.
 */
final class ListenBridge {
    static final int REQUEST = 4101;
    private static final String DENIED = "mic_denied";

    private final AppCompatActivity activity;
    private final WebView page;
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private volatile boolean broken; // no on-device English: stop offering until the next start

    ListenBridge(AppCompatActivity activity, WebView page) {
        this.activity = activity;
        this.page = page;
    }

    private boolean allowed() {
        return ContextCompat.checkSelfPermission(activity, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public boolean available() {
        if (broken || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false;
        if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(activity)) return false;
        return allowed() || !activity.getPreferences(Context.MODE_PRIVATE).getBoolean(DENIED, false);
    }

    @JavascriptInterface
    public void start() {
        main.post(() -> {
            if (!activity.getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)) return;
            if (!available()) send("unavailable", null);
            else if (!allowed()) ActivityCompat.requestPermissions(activity, new String[] {Manifest.permission.RECORD_AUDIO}, REQUEST);
            else listen();
        });
    }

    /** She taps the mic again to finish. */
    @JavascriptInterface
    public void finish() {
        main.post(() -> {
            if (recognizer != null) recognizer.stopListening();
        });
    }

    @JavascriptInterface
    public void stop() {
        main.post(this::release);
    }

    /** Home, lock, back: the microphone goes off and the button resets. */
    void cancel() {
        if (recognizer == null) return;
        release();
        send("none", null);
    }

    /** After the permission question she taps again; nothing listens by itself. */
    void answered(int[] results) {
        if (results.length == 0) {
            send("none", null);
            return;
        }
        boolean yes = results[0] == PackageManager.PERMISSION_GRANTED;
        activity.getPreferences(Context.MODE_PRIVATE).edit().putBoolean(DENIED, !yes).apply();
        send(yes ? "allowed" : "denied", null);
    }

    private void release() {
        main.removeCallbacksAndMessages(null);
        if (recognizer == null) return;
        recognizer.cancel();
        recognizer.destroy();
        recognizer = null;
    }

    private void listen() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return;
        release();
        try {
            recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(activity);
            recognizer.setRecognitionListener(new Heard());
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US");
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
            intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            recognizer.startListening(intent);
        } catch (RuntimeException e) {
            release();
            broken = true;
            send("unavailable", null);
            return;
        }
        send("listening", null);
        // Never left open: it is asked to finish, then shut.
        main.postDelayed(() -> {
            if (recognizer != null) recognizer.stopListening();
        }, 7000);
        main.postDelayed(this::cancel, 10000);
    }

    private void send(String type, ArrayList<String> words) {
        try {
            JSONObject message = new JSONObject().put("type", type);
            if (words != null) message.put("words", new JSONArray(words));
            String script = "window.__heard && window.__heard(" + message + ")";
            main.post(() -> page.evaluateJavascript(script, null));
        } catch (JSONException e) {
            // Nothing to say; the page gives up on its own.
        }
    }

    private final class Heard implements RecognitionListener {
        @Override
        public void onResults(Bundle results) {
            ArrayList<String> words = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            release();
            send("results", words == null ? new ArrayList<>() : words);
        }

        @Override
        public void onError(int error) {
            release();
            // Numbers, as some of these names are newer than the oldest tablet this builds for.
            // 1, 2, 4: wanted a network or server. 12, 13: no on-device English.
            if (error == 1 || error == 2 || error == 4 || error == 12 || error == 13) {
                broken = true;
                send("unavailable", null);
            } else {
                send(error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "denied" : "none", null);
            }
        }

        @Override public void onReadyForSpeech(Bundle params) { }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float level) { }
        @Override public void onBufferReceived(byte[] audio) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onPartialResults(Bundle partial) { }
        @Override public void onEvent(int type, Bundle params) { }
    }
}
