package org.effort.home;

import android.os.Build;
import android.os.SystemClock;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Joins FilmLink to the pages, and shuts every other way a page could use the network. */
final class FilmDoor {
    private static FilmLink link;
    private static MainActivity home;
    private static volatile boolean closed;

    /** Takes the place of Capacitor's own plugin, which would fetch any address a page asked for. */
    @CapacitorPlugin(name = "CapacitorHttp")
    public static class NoHttp extends Plugin { }

    static void before(MainActivity activity) {
        activity.registerPlugin(NoHttp.class);
    }

    private static WebResourceResponse no() {
        return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    /**
     * /_films/play/ID, /_films/picture/ID and /_films/look/ID. The web view moves to the asked-for place itself by
     * skipping, so it is handed the whole film from the start, the same way Capacitor hands over its own files.
     */
    private static WebResourceResponse serve(FilmLink made, WebResourceRequest request) {
        String[] way = String.valueOf(request.getUrl().getPath()).split("/");
        if (way.length != 4 || !"GET".equals(request.getMethod())) return no();
        Map<String, String> head = new HashMap<>();
        head.put("Cache-Control", "no-store");
        if (!way[2].equals("play")) {
            FilmLink.Picture p = made.picture(way[3], way[2].equals("look"));
            return p == null ? no() : new WebResourceResponse(p.type, null, 200, "OK", head, new ByteArrayInputStream(p.bytes));
        }
        InputStream film = made.play(way[3]);
        if (film == null) return no();
        try {
            int size = film.available();
            head.put("Accept-Ranges", "bytes");
            String range = request.getRequestHeaders().get("Range");
            if (range == null) range = request.getRequestHeaders().get("range");
            if (range == null) return new WebResourceResponse("video/mp4", null, 200, "OK", head, film);
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("bytes=([0-9]{1,10})-([0-9]{0,10})").matcher(range);
            if (!m.matches() || Long.parseLong(m.group(1)) >= size) { film.close(); return no(); }
            long to = m.group(2).isEmpty() ? size - 1 : Math.min(size - 1, Long.parseLong(m.group(2)));
            head.put("Content-Range", "bytes " + m.group(1) + "-" + to + "/" + size);
            return new WebResourceResponse("video/mp4", null, 206, "Partial Content", head, film);
        } catch (IOException e) { return no(); }
    }

    static void open(MainActivity activity, SaveStore saves) {
        home = activity;
        closed = false;
        WebView view = activity.getBridge().getWebView();
        // The games stay as offline as they were before the app could reach anything.
        view.getSettings().setBlockNetworkLoads(true);
        if (Build.VERSION.SDK_INT >= 24) ServiceWorkerController.getInstance().getServiceWorkerWebSettings().setBlockNetworkLoads(true);

        File dir = new File(activity.getNoBackupFilesDir(), "films");
        String server = BuildConfig.FILM_SERVER;
        FilmLink made = new FilmLink(dir, server.startsWith("https://") ? server : null, saves, SystemClock::elapsedRealtime, dir::getUsableSpace);
        link = made;
        activity.getBridge().setWebViewClient(new BridgeWebViewClient(activity.getBridge()) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                String scheme = request.getUrl().getScheme();
                boolean web = "http".equals(scheme) || "https".equals(scheme);
                if (web && !("https".equals(scheme) && "localhost".equals(request.getUrl().getAuthority()))) return no();
                if (web && String.valueOf(request.getUrl().getPath()).startsWith("/_films/")) return serve(made, request);
                return super.shouldInterceptRequest(v, request);
            }
        });

        ExecutorService line = Executors.newSingleThreadExecutor(), watch = Executors.newSingleThreadExecutor();
        // Films keep coming while she plays something else, and start again by themselves after a drop.
        Thread carrier = new Thread(() -> {
            long pause = 2000;
            while (!closed) {
                try {
                    if (made.wants()) { made.carry(); pause = made.wants() ? Math.min(pause * 2, 60000) : 2000; } else pause = 2000;
                    synchronized (made) { made.wait(pause); }
                } catch (InterruptedException e) { return; }
            }
        }, "films");
        carrier.setPriority(Thread.MIN_PRIORITY);
        carrier.start();

        view.addJavascriptInterface(new Object() {
            @JavascriptInterface public String state() { return made.state(); }
            @JavascriptInterface public String list() { return made.list(); }
            @JavascriptInterface public String rent(String id) {
                String why = made.rent(id);
                synchronized (made) { made.notifyAll(); }
                return why;
            }
            @JavascriptInterface public boolean giveBack(String id) { return made.giveBack(id); }
            @JavascriptInterface public boolean unlock(String pin) { return made.unlock(pin); }
            @JavascriptInterface public void lock() { made.lock(); }
            @JavascriptInterface public boolean cap(String bytes) { return made.setCap(bytes); }
            @JavascriptInterface public boolean clear() { return made.clear(); }
            @JavascriptInterface public boolean unpair() { return made.unpair(); }
            /** The screen stays lit while a film is really playing. No permission is needed for this. */
            @JavascriptInterface public void awake(boolean on) { activity.runOnUiThread(() -> lit(on)); }

            /** The answer comes back through window.__films(ticket, status, body). */
            @JavascriptInterface
            public void ask(int ticket, String what, String a, String b, boolean yes) {
                ("watch".equals(what) ? watch : line).execute(() -> {
                    FilmLink.Reply r;
                    switch (String.valueOf(what)) {
                        case "refresh": r = made.refresh(); break;
                        case "watch": r = made.watch(); break;
                        case "join": r = made.join(a); break;
                        case "all": r = made.all(); break;
                        case "approve": r = made.approve(a, b, yes); break;
                        default: r = new FilmLink.Reply(400, "");
                    }
                    String js = "window.__films && window.__films(" + ticket + "," + r.status + "," + JSONObject.quote(r.body) + ")";
                    activity.runOnUiThread(() -> view.evaluateJavascript(js, null));
                });
            }
        }, "DeviceFilms");
    }

    private static void lit(boolean on) {
        if (home == null) return;
        if (on) home.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else home.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    static void pause() {
        if (link != null) link.lock();
        lit(false);
    }

    static void close() {
        closed = true;
        FilmLink was = link;
        if (was != null) synchronized (was) { was.notifyAll(); }
        home = null;
        link = null;
    }
}
