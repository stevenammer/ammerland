package org.effort.home;

import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Save and open a backup with Android's own file picker, which needs no permission: the app only
 * ever sees the one file the grown-up picks. Answers go to window.__backup(what).
 */
final class BackupBridge {
    private final AppCompatActivity activity;
    private final WebView page;
    private final BackupFile out, in;
    private final ActivityResultLauncher<String> save;
    private final ActivityResultLauncher<String[]> open;

    /** Made in onCreate, because Android only takes these registrations before the screen starts. */
    BackupBridge(AppCompatActivity activity, WebView page) {
        this.activity = activity;
        this.page = page;
        File dir = activity.getNoBackupFilesDir();
        out = new BackupFile(new File(dir, "backup-out"));
        in = new BackupFile(new File(dir, "backup-in"));
        save = activity.registerForActivityResult(new ActivityResultContracts.CreateDocument("application/json"), this::saveTo);
        open = activity.registerForActivityResult(new ActivityResultContracts.OpenDocument(), this::openFrom);
    }

    private void tell(String what) {
        activity.runOnUiThread(() -> page.evaluateJavascript("window.__backup && window.__backup('" + what + "')", null));
    }

    private void saveTo(Uri uri) {
        if (uri == null) { out.clear(); tell("cancelled"); return; }
        new Thread(() -> {
            boolean ok = false;
            try (OutputStream to = activity.getContentResolver().openOutputStream(uri, "wt")) {
                ok = to != null && out.copyTo(to);
            } catch (IOException | RuntimeException e) {
                ok = false;
            }
            out.clear();
            tell(ok ? "saved" : "failed");
        }).start();
    }

    private void openFrom(Uri uri) {
        if (uri == null) { tell("cancelled"); return; }
        new Thread(() -> {
            boolean ok = false;
            try (InputStream from = activity.getContentResolver().openInputStream(uri)) {
                ok = from != null && in.copyFrom(from);
            } catch (IOException | RuntimeException e) {
                ok = false;
            }
            tell(ok ? "picked" : "unreadable");
        }).start();
    }

    @JavascriptInterface
    public boolean begin() {
        return out.begin();
    }

    @JavascriptInterface
    public boolean add(String piece) {
        return out.append(piece);
    }

    @JavascriptInterface
    public void save(String name) {
        activity.runOnUiThread(() -> {
            try { save.launch(name.replaceAll("[^A-Za-z0-9 ._-]", "")); } catch (ActivityNotFoundException e) { out.clear(); tell("nopicker"); }
        });
    }

    @JavascriptInterface
    public void open() {
        activity.runOnUiThread(() -> {
            in.clear();
            try { open.launch(new String[] {"*/*"}); } catch (ActivityNotFoundException e) { tell("nopicker"); }
        });
    }

    /** How much of a picked file is waiting. Zero when there is none. */
    @JavascriptInterface
    public int waiting() {
        return (int) in.length();
    }

    @JavascriptInterface
    public String read(int from, int size) {
        return in.read(from, size);
    }

    @JavascriptInterface
    public void forget() {
        in.clear();
    }
}
