package org.effort.home;

import android.os.Build;
import android.os.SystemClock;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** Joins ChannelLink to the pages, and shuts every other way a page could use the network. */
final class ChannelDoor {
    private static final String RECORD = "https://localhost/channel/record.html";
    private static ChannelLink link;
    private static volatile boolean showing;

    /** Takes the place of Capacitor's own plugin, which would fetch any address a page asked for. */
    @CapacitorPlugin(name = "CapacitorHttp")
    public static class NoHttp extends Plugin { }

    static void before(MainActivity activity) {
        activity.registerPlugin(NoHttp.class);
    }

    static void open(MainActivity activity, SaveStore saves) {
        WebView view = activity.getBridge().getWebView();
        // The games stay as offline as they were before the app could reach anything.
        view.getSettings().setBlockNetworkLoads(true);
        if (Build.VERSION.SDK_INT >= 24) ServiceWorkerController.getInstance().getServiceWorkerWebSettings().setBlockNetworkLoads(true);
        activity.getBridge().setWebViewClient(new BridgeWebViewClient(activity.getBridge()) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                String scheme = request.getUrl().getScheme();
                boolean web = "http".equals(scheme) || "https".equals(scheme);
                if (web && !("https".equals(scheme) && "localhost".equals(request.getUrl().getAuthority()))) {
                    return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
                }
                return super.shouldInterceptRequest(v, request);
            }
        });

        // The camera and microphone open for one screen only, the one with her Record button. Android asks then.
        activity.getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(activity.getBridge()) {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                String url = view.getUrl();
                boolean recording = url != null && (url.equals(RECORD) || url.startsWith(RECORD + "?")) && "https://localhost".equals(request.getOrigin().toString().replaceAll("/$", ""));
                if (recording) super.onPermissionRequest(request); else request.deny();
            }
        });

        String server = BuildConfig.CHANNEL_SERVER;
        ChannelLink made = new ChannelLink(new File(activity.getNoBackupFilesDir(), "channel"), server.startsWith("https://") ? server : null, saves, SystemClock::elapsedRealtime);
        link = made;
        ExecutorService line = Executors.newSingleThreadExecutor();
        // Sending has its own thread, so a long episode never holds up the page. While the app is on the
        // screen it tries again by itself; there is no background service.
        ScheduledExecutorService mail = Executors.newSingleThreadScheduledExecutor();
        showing = true;
        mail.scheduleWithFixedDelay(() -> {
            try { if (showing && made.waiting()) made.send(); } catch (RuntimeException e) { /* tried again next time */ }
        }, 10, 45, TimeUnit.SECONDS);
        view.addJavascriptInterface(new Object() {
            @JavascriptInterface public String state() { return made.state(); }
            @JavascriptInterface public String seen() { return made.seen(); }
            @JavascriptInterface public String draft(String json) { return made.draft(json); }
            @JavascriptInterface public boolean redraft(String id, String json) { return made.redraft(id, json); }
            @JavascriptInterface public double append(String id, String part, String b64) {
                try { return made.append(id, part, Base64.decode(b64, Base64.DEFAULT)); } catch (IllegalArgumentException e) { return -1; }
            }
            @JavascriptInterface public boolean uncut(String id) { return made.uncut(id); }
            @JavascriptInterface public String item(String id) { return made.item(id); }
            @JavascriptInterface public String reply(String id) { return made.reply(id); }
            @JavascriptInterface public String bytes(String id, double at) { return Base64.encodeToString(made.bytes(id, (long) at), Base64.NO_WRAP); }
            @JavascriptInterface public boolean publish(String id, String json) { return made.publish(id, json); }
            @JavascriptInterface public String say(String json) { return made.say(json); }
            @JavascriptInterface public boolean drop(String id) { return made.drop(id); }
            @JavascriptInterface public boolean takeBack(String what, String id) { return made.takeBack(what, id); }
            @JavascriptInterface public boolean forget(String id) { return made.forget(id); }
            @JavascriptInterface public boolean unlock(String pin) { return made.unlock(pin); }
            @JavascriptInterface public void lock() { made.lock(); }
            @JavascriptInterface public boolean clear() { return made.clear(); }
            @JavascriptInterface public boolean unpair() { return made.unpair(); }

            /** The answer comes back through window.__channel(ticket, status, body). */
            @JavascriptInterface
            public void ask(int ticket, String what, String arg, boolean on) {
                ("send".equals(what) ? mail : line).execute(() -> {
                    ChannelLink.Reply r;
                    switch (String.valueOf(what)) {
                        case "pair": r = made.pair(arg); break;
                        case "send": r = made.send(); break;
                        case "feed": r = made.feed(); break;
                        case "heart": r = made.heart(arg, on); break;
                        case "title": r = made.title(arg); break;
                        case "review": r = made.review(); break;
                        case "pause": r = made.pause(on); break;
                        case "invite": r = made.invite(arg); break;
                        case "again": r = made.again(arg); break;
                        case "uninvite": r = made.uninvite(arg); break;
                        case "revoke": r = made.revoke(arg); break;
                        case "removePost": r = made.removePost(arg); break;
                        case "removeComment": r = made.removeComment(arg); break;
                        default: r = new ChannelLink.Reply(400, "");
                    }
                    String js = "window.__channel && window.__channel(" + ticket + "," + r.status + "," + JSONObject.quote(r.body) + ")";
                    activity.runOnUiThread(() -> view.evaluateJavascript(js, null));
                });
            }
        }, "DeviceChannel");
    }

    static void lock() {
        showing = false;
        if (link != null) link.lock();
    }

    static void shown() { showing = true; }
}
