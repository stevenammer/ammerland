package org.effort.home;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The one way out of the app. It talks to a single server fixed when the app was built. Pages can't name an
 * address or see a key. She posts without asking; people, invites, pause and removing others' words need the
 * grown-up's PIN, checked here in native code and backed by a second key the server asks for.
 *
 * Everything she makes is a folder that only ever moves forward: drafts, then outbox once she taps Post, then
 * sent once the server says it is stored. Moving a folder is one step, so closing the app at any moment leaves
 * it in exactly one place. Its random name is also its name on the server, so sending it twice makes one post.
 * Plain Java, so the node tests can run it without a tablet.
 */
final class ChannelLink {
    static final int MOST_BYTES = 6_000_000, MOST_DRAFTS = 60, MOST_OUT = 60, MOST_KEPT = 150, PIECE = 1_048_576;
    static final long MOST_EPISODE = 60_000_000L, KEEP_FREE = 300_000_000L, MOST_SENT = 1_500_000_000L;
    private static final long OPEN_FOR = 10 * 60_000L, SHUT_FOR = 5 * 60_000L;
    private static final Charset UTF8 = Charset.forName("UTF-8");
    private static final String POST = "post.json", COMMENT = "comment.json", RAW = "raw", CUT = "cut", MEDIA = "media", WHY = "why";

    /** status 0 means the server could not be reached; -1 means a grown-up has to type the PIN first. */
    static final class Reply {
        final int status;
        final String body;
        Reply(int status, String body) { this.status = status; this.body = body; }
    }

    interface Clock { long now(); }

    private final File dir, drafts, outbox, sent, gone, key, grown, tries, hold, seen;
    private final String base;
    private final SaveStore saves;
    private final Clock clock;
    private final Object line = new Object();
    private long openUntil = -1;

    /** clock counts up steadily and ignores the tablet's date. */
    ChannelLink(File dir, String base, SaveStore saves, Clock clock) {
        this.dir = dir;
        this.base = allowed(base) ? base : null;
        this.saves = saves;
        this.clock = clock;
        drafts = new File(dir, "drafts");
        outbox = new File(dir, "outbox");
        sent = new File(dir, "sent");
        gone = new File(dir, "gone");
        key = new File(dir, "key");
        grown = new File(dir, "grown");
        tries = new File(dir, "tries");
        hold = new File(dir, "hold");
        seen = new File(dir, "feed");
        for (File f : new File[] {drafts, outbox, sent, gone}) f.mkdirs();
        bringOver();
    }

    static boolean allowed(String base) {
        // The second form is for tests on a computer. The app itself refuses anything but https.
        return base != null && (base.matches("https://[a-z0-9.-]+(:[0-9]{1,5})?") || base.matches("http://127\\.0\\.0\\.1:[0-9]{1,5}"));
    }

    /**
     * The first version asked a grown-up about every post. Whatever was still waiting then, or said yes to and
     * not sent, becomes a draft: she may post it now, but nothing goes out because the rules changed.
     */
    private void bringOver() {
        for (File from : new File[] {new File(dir, "waiting"), new File(dir, "approved"), sent}) {
            File[] all = from.listFiles();
            if (all == null) continue;
            for (File old : all) {
                String name = old.getName();
                if (!old.isFile() || !name.matches("[a-f0-9]{64}")) continue;
                boolean stays = from.equals(sent);
                File to = new File(stays ? sent : drafts, stays ? name + ".d" : name.substring(0, 32));
                try {
                    if (!to.exists()) {
                        File half = new File(dir, "half");
                        wipe(half);
                        half.mkdirs();
                        if (!write(new File(half, POST), read(old)) || !half.renameTo(to)) continue;
                    }
                } catch (IOException e) { continue; }
                if (old.delete() && stays) to.renameTo(old);
            }
            if (!from.equals(sent)) from.delete();
        }
        // Cut off between the two steps above.
        File[] half = sent.listFiles();
        if (half != null) for (File f : half) if (f.getName().endsWith(".d")) f.renameTo(new File(sent, f.getName().replace(".d", "")));
    }

    // ---------- what the pages may do without a PIN ----------
    synchronized String state() {
        StringBuilder why = new StringBuilder("{");
        File[] all = drafts.listFiles();
        if (all != null) for (File d : all) {
            File note = new File(d, WHY);
            if (!note.exists()) continue;
            try { why.append(why.length() > 1 ? "," : "").append(quote(d.getName())).append(':').append(quote(new String(read(note), UTF8))); } catch (IOException e) { /* no reason to show */ }
        }
        return "{\"ready\":" + (base != null) + ",\"paired\":" + paired() + ",\"open\":" + isOpen() + ",\"paused\":" + hold.exists()
                + ",\"drafts\":" + names(drafts, POST) + ",\"outbox\":" + names(outbox, POST) + ",\"replies\":" + names(outbox, COMMENT) + ",\"sent\":" + names(sent, POST) + ",\"why\":" + why + "}}";
    }

    private boolean paired() { return base != null && key.exists(); }

    /** The last look at the channel, for when there is no wifi. Empty once this tablet is shut out or sharing is paused. */
    synchronized String seen() {
        try { return paired() && !hold.exists() && seen.exists() ? new String(read(seen), UTF8) : ""; } catch (IOException e) { return ""; }
    }

    /** Starts a draft and returns its id, or "" when it was not kept. Drafts never leave the tablet. */
    synchronized String draft(String json) {
        byte[] bytes = json.getBytes(UTF8);
        if (base == null || bytes.length > MOST_BYTES || count(drafts) >= MOST_DRAFTS || !room()) return "";
        String id = newId();
        return place(new File(drafts, id), POST, bytes) ? id : "";
    }

    synchronized boolean redraft(String id, String json) {
        byte[] bytes = json.getBytes(UTF8);
        return has(drafts, id) && bytes.length <= MOST_BYTES && write(new File(new File(drafts, id), POST), bytes);
    }

    /** Adds a piece of a recording, on disk before it returns, and answers how much there is now. -1 when it was not kept. */
    synchronized long append(String id, String part, byte[] bytes) {
        if (!has(drafts, id) || !(RAW.equals(part) || CUT.equals(part)) || !room()) return -1;
        File file = new File(new File(drafts, id), part);
        long before = file.length();
        if (before + bytes.length > MOST_EPISODE) return -1;
        try (FileOutputStream out = new FileOutputStream(file, true)) {
            out.write(bytes);
            out.getFD().sync();
            return before + bytes.length;
        } catch (IOException e) {
            // Half a piece would spoil what follows it.
            try (RandomAccessFile f = new RandomAccessFile(file, "rw")) { f.setLength(before); } catch (IOException again) { /* the page is told below */ }
            return -1;
        }
    }

    /** Forgets a cut that was started, so it can be made again. The recording itself stays. */
    synchronized boolean uncut(String id) {
        if (!has(drafts, id)) return false;
        File file = new File(new File(drafts, id), CUT);
        return file.delete() || !file.exists();
    }

    synchronized String item(String id) {
        File box = find(id);
        try { return box == null ? null : new String(read(new File(box, POST)), UTF8); } catch (IOException e) { return null; }
    }

    /** Something she said that is still on its way. */
    synchronized String reply(String id) {
        try { return has(outbox, id) ? new String(read(new File(new File(outbox, id), COMMENT)), UTF8) : null; } catch (IOException e) { return null; }
    }

    /** Up to a quarter of a megabyte of a recording, from a place in it. Nothing at the end. */
    synchronized byte[] bytes(String id, long at) {
        File box = find(id);
        if (box == null || at < 0) return new byte[0];
        File file = new File(box, RAW).exists() ? new File(box, RAW) : new File(box, MEDIA);
        try (RandomAccessFile f = new RandomAccessFile(file, "r")) {
            if (at >= f.length()) return new byte[0];
            byte[] out = new byte[(int) Math.min(262144, f.length() - at)];
            f.seek(at);
            f.readFully(out);
            return out;
        } catch (IOException e) { return new byte[0]; }
    }

    /** She tapped Post. From here it is sent until the server says it is stored. Needs no grown-up. */
    synchronized boolean publish(String id, String json) {
        byte[] bytes = json.getBytes(UTF8);
        if (!paired() || !has(drafts, id) || bytes.length > MOST_BYTES || count(outbox) >= MOST_OUT) return false;
        File from = new File(drafts, id), cut = new File(from, CUT);
        // Only what she kept goes: a recording without its finished cut stays a draft.
        if (new File(from, RAW).exists() && !cut.exists()) return false;
        if (!write(new File(from, POST), bytes)) return false;
        if (cut.exists() && !cut.renameTo(new File(from, MEDIA))) return false;
        new File(from, WHY).delete();
        // Oldest first, even when the tablet's clock was moved.
        new File(from, POST).setLastModified(Math.max(System.currentTimeMillis(), newest(outbox) + 1000));
        if (!from.renameTo(new File(outbox, id))) return false;
        new File(new File(outbox, id), RAW).delete();
        return true;
    }

    /** A comment or an answer from her. Kept like a post until it is stored. */
    synchronized String say(String json) {
        byte[] bytes = json.getBytes(UTF8);
        Matcher m = Pattern.compile("^\\{\"id\":\"([a-f0-9]{32})\",").matcher(json);
        if (!paired() || !m.find() || bytes.length > 4000 || count(outbox) >= MOST_OUT) return "";
        File to = new File(outbox, m.group(1));
        if (to.exists() || !place(to, COMMENT, bytes)) return "";
        new File(to, COMMENT).setLastModified(Math.max(System.currentTimeMillis(), newest(outbox) + 1000));
        return m.group(1);
    }

    /** Throws a draft away. */
    synchronized boolean drop(String id) { return has(drafts, id) && wipe(new File(drafts, id)); }

    /**
     * Takes back something of hers, sent or on its way. Written down first: it may have been stored without the
     * answer getting here, so the server is told until it says yes. what is "post" or "comment".
     */
    synchronized boolean takeBack(String what, String id) {
        if (!isId(id) || !("post".equals(what) || "comment".equals(what))) return false;
        if (!write(new File(gone, id), what.getBytes(UTF8))) return false;
        wipe(new File(outbox, id));
        wipe(new File(sent, id));
        return true;
    }

    /** The server no longer has it, so the tablet's copy goes too. */
    synchronized boolean forget(String id) { return has(sent, id) && wipe(new File(sent, id)); }

    synchronized boolean waiting() {
        return paired() && (count(gone) > 0 || (!hold.exists() && count(outbox) > 0) || "1".equals(text(hold)));
    }

    // ---------- the grown-up's part ----------
    /** Five wrong PINs shut this for five minutes, counted here and not in any page. */
    synchronized boolean unlock(String pin) {
        openUntil = -1;
        long now = clock.now();
        String[] kept = {"0", "0"};
        try { if (tries.exists()) kept = new String(read(tries), UTF8).split(" "); } catch (IOException e) { return false; }
        int wrong;
        long shutAt;
        try { wrong = Integer.parseInt(kept[0]); shutAt = Long.parseLong(kept[1]); } catch (RuntimeException e) { wrong = 5; shutAt = now; }
        if (wrong >= 5) {
            // The steady clock starts over when the tablet does; then the wait starts over too.
            if (shutAt > now) { shutAt = now; write(tries, ("5 " + now).getBytes(UTF8)); }
            if (now - shutAt < SHUT_FOR) return false;
            wrong = 0;
        }
        String stored = saves.get("parent.pin");
        // Counted before it is checked, so closing the app in between is no free guess.
        if (!write(tries, ((wrong + 1) + " " + now).getBytes(UTF8))) return false;
        if (stored == null || pin == null || !pin.matches("[0-9]{4}") || !stored.equals(hash(("parent:" + pin).getBytes(UTF8)))) return false;
        if (!tries.delete()) return false;
        openUntil = now + OPEN_FOR;
        return true;
    }

    synchronized void lock() { openUntil = -1; }

    synchronized boolean isOpen() { return clock.now() < openUntil; }

    /** For "Make it new": drafts and copies go, and what was on its way is taken back. The connection stays. */
    synchronized boolean clear() {
        if (!isOpen()) return false;
        boolean done = true;
        File[] going = outbox.listFiles();
        if (going != null) for (File f : going) done &= takeBack(new File(f, COMMENT).exists() ? "comment" : "post", f.getName());
        for (File folder : new File[] {drafts, sent}) {
            File[] all = folder.listFiles();
            if (all != null) for (File f : all) done &= wipe(f);
        }
        seen.delete();
        return done;
    }

    synchronized boolean unpair() {
        if (!isOpen()) return false;
        seen.delete();
        return (grown.delete() || !grown.exists()) & (key.delete() || !key.exists());
    }

    // ---------- the network, never on the screen's thread ----------
    Reply pair(String code) {
        if (!isOpen()) return new Reply(-1, "");
        if (code == null || !code.matches("[A-Z0-9]{10}")) return new Reply(400, "");
        Reply r = call("POST", "/api/tablet/pair", ("{\"code\":\"" + code + "\"}").getBytes(UTF8), null);
        if (r.status != 200) return r;
        Matcher m = Pattern.compile("^\\{\"key\":\"([A-Za-z0-9_-]{20,64})\",\"grown\":\"([A-Za-z0-9_-]{20,64})\"\\}$").matcher(r.body);
        // The keys stay here; the page only hears that it worked.
        synchronized (this) { return m.find() && write(grown, m.group(2).getBytes(UTF8)) && write(key, m.group(1).getBytes(UTF8)) ? new Reply(200, "{}") : new Reply(500, ""); }
    }

    /** Sends whatever is on its way, oldest first. What can't go now stays for next time. */
    Reply send() {
        synchronized (line) {
            if (!paired()) return new Reply(401, "");
            if ("1".equals(text(hold))) {
                // A pause that was set without wifi. It was made with the PIN, and it only ever shares less.
                if (call("POST", "/api/grown/pause", "{\"on\":true}".getBytes(UTF8), grown).status == 200) synchronized (this) { if (hold.exists()) write(hold, "2".getBytes(UTF8)); }
            }
            Reply last = takeBacks();
            if (last.status != 200) return last;
            for (File box : byAge(outbox)) {
                if (hold.exists()) return new Reply(423, "");
                Reply r = sendOne(box);
                if (r.status == 200) arrived(box);
                else if (r.status == 410 || (r.status == 404 && new File(box, COMMENT).exists())) synchronized (this) { wipe(box); } // taken down there already
                else if (r.status == 400 || r.status == 413 || r.status == 415) { refused(box, r); last = r; }
                else if (box.exists()) { last = r; break; }
            }
            Reply after = takeBacks(); // something taken back while it was going out
            return last.status == 200 ? after : last;
        }
    }

    private Reply takeBacks() {
        for (File f : byAge(gone)) {
            if (!isId(f.getName())) continue;
            Reply r = call("POST", "comment".equals(text(f)) ? "/api/tablet/uncomment" : "/api/tablet/remove", ("{\"id\":\"" + f.getName() + "\"}").getBytes(UTF8), key);
            // 400 and 403 mean there is nothing of hers by that name.
            if (r.status == 200 || r.status == 400 || r.status == 403) f.delete(); else return r;
        }
        return new Reply(200, "{}");
    }

    private Reply sendOne(File box) {
        String id = box.getName();
        if (!isId(id)) return new Reply(400, "");
        try {
            if (new File(box, COMMENT).exists()) return call("POST", "/api/tablet/comment", read(new File(box, COMMENT)), key);
            File media = new File(box, MEDIA);
            byte[] json = read(new File(box, POST));
            if (!media.exists()) return call("POST", "/api/tablet/share?id=" + id, json, key);
            long size = media.length(), at = 0;
            String sum = sum(media);
            byte[] piece = new byte[PIECE];
            for (int again = 0; ; again++) {
                // The first piece asks how much is already there, so a cut-off upload carries on where it stopped.
                Reply r = call("POST", "/api/tablet/upload?id=" + id + "&at=0", new byte[0], key);
                for (long turns = size / PIECE + 5; r.status == 200; turns--) {
                    long have = have(r);
                    if (have < 0 || have >= size || turns < 0) break;
                    at = have;
                    int n = (int) Math.min(PIECE, size - at);
                    try (RandomAccessFile f = new RandomAccessFile(media, "r")) { f.seek(at); f.readFully(piece, 0, n); }
                    if (hold.exists()) return new Reply(423, "");
                    r = call("POST", "/api/tablet/upload?id=" + id + "&at=" + at, Arrays.copyOf(piece, n), key);
                }
                if (r.status != 200) return r;
                r = call("POST", "/api/tablet/share?id=" + id + "&size=" + size + "&sum=" + sum, json, key);
                // The pieces did not add up to the same file: the server dropped them, so once more from the start.
                if (r.status != 409 || again >= 1) return r.status == 409 ? new Reply(0, "") : r;
            }
        } catch (IOException e) {
            return new Reply(box.exists() ? 0 : 410, "");
        }
    }

    private static long have(Reply r) {
        Matcher m = Pattern.compile("\"have\":(-?[0-9]{1,12})").matcher(r.body);
        return m.find() ? Long.parseLong(m.group(1)) : Long.MAX_VALUE;
    }

    private synchronized void arrived(File box) {
        if (!box.exists()) return; // she took it back meanwhile; that is sent next
        if (new File(box, COMMENT).exists()) { wipe(box); return; }
        box.renameTo(new File(sent, box.getName()));
        trim();
    }

    /** The server would not take it as it is. It goes back to being a draft that says why. */
    private synchronized void refused(File box, Reply r) {
        if (!box.exists()) return;
        if (new File(box, COMMENT).exists() || !isId(box.getName())) { wipe(box); return; }
        Matcher m = Pattern.compile("\"error\":\"([a-z ]{1,20})\"").matcher(r.body);
        write(new File(box, WHY), (m.find() ? m.group(1) : "refused").getBytes(UTF8));
        box.renameTo(new File(drafts, box.getName()));
    }

    Reply feed() {
        Reply r = call("GET", "/api/tablet/feed", null, key);
        synchronized (this) {
            if (r.status == 200) write(seen, r.body.getBytes(UTF8));
            else if (r.status == 401 || r.status == 423) seen.delete();
        }
        return r;
    }

    Reply heart(String comment, boolean on) {
        return isId(comment) ? call("POST", "/api/tablet/heart", ("{\"comment\":\"" + comment + "\",\"on\":" + on + "}").getBytes(UTF8), key) : new Reply(400, "");
    }

    Reply title(String words) { return call("POST", "/api/tablet/title", ("{\"title\":" + quote(words) + "}").getBytes(UTF8), key); }

    Reply review() { return isOpen() ? call("GET", "/api/grown/review", null, grown) : new Reply(-1, ""); }

    /** Pausing holds everything on this tablet at once, wifi or not. Starting again waits for the server. */
    Reply pause(boolean on) {
        synchronized (this) {
            if (!isOpen()) return new Reply(-1, "");
            if (on && !write(hold, "1".getBytes(UTF8))) return new Reply(500, "");
        }
        Reply r = asGrown("pause", "{\"on\":" + on + "}");
        synchronized (this) {
            if (r.status == 200) { if (on) { write(hold, "2".getBytes(UTF8)); seen.delete(); } else hold.delete(); }
        }
        return r;
    }

    Reply invite(String name) { return asGrown("invite", "{\"name\":" + quote(name) + "}"); }
    Reply again(String member) { return asGrown("invite", "{\"member\":" + quote(member) + "}"); }
    Reply uninvite(String id) { return asGrown("uninvite", "{\"id\":" + quote(id) + "}"); }
    Reply revoke(String id) { return asGrown("revoke", "{\"id\":" + quote(id) + "}"); }
    Reply removeComment(String id) { return asGrown("remove", "{\"comment\":" + quote(id) + "}"); }

    Reply removePost(String id) {
        Reply r = asGrown("remove", "{\"post\":" + quote(id) + "}");
        if (r.status == 200 && isId(id)) synchronized (this) { wipe(new File(sent, id)); wipe(new File(outbox, id)); }
        return r;
    }

    private Reply asGrown(String what, String json) {
        return isOpen() ? call("POST", "/api/grown/" + what, json.getBytes(UTF8), grown) : new Reply(-1, "");
    }

    private Reply call(String method, String path, byte[] body, File with) {
        if (base == null) return new Reply(0, "");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(base + path).openConnection(java.net.Proxy.NO_PROXY);
            c.setInstanceFollowRedirects(false); // never handed on to another address
            c.setConnectTimeout(8000);
            c.setReadTimeout(30000);
            c.setUseCaches(false);
            c.setRequestMethod(method);
            c.setRequestProperty("User-Agent", "channel");
            if (with != null) {
                if (!with.exists()) return new Reply(401, "");
                c.setRequestProperty("Authorization", "Bearer " + new String(read(with), UTF8));
            }
            if (body != null) {
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(body.length);
                c.setRequestProperty("Content-Type", path.startsWith("/api/tablet/upload") ? "application/octet-stream" : "application/json");
                try (OutputStream out = c.getOutputStream()) { out.write(body); }
            }
            int status = c.getResponseCode();
            String type = c.getContentType();
            // A hotel sign-in page or anything else that isn't our server counts as not reached.
            if (type == null || !type.startsWith("application/json") || (status >= 300 && status < 400)) return new Reply(0, "");
            InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (in != null) {
                byte[] part = new byte[8192];
                for (int n; (n = in.read(part)) > 0; ) {
                    out.write(part, 0, n);
                    if (out.size() > 8_000_000) return new Reply(0, "");
                }
            }
            return new Reply(status, new String(out.toByteArray(), UTF8));
        } catch (IOException | RuntimeException e) {
            return new Reply(0, "");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    // ---------- files ----------
    private static boolean isId(String id) { return id != null && id.matches("[a-f0-9]{16}|[a-f0-9]{32}|[a-f0-9]{64}"); }

    private static String newId() {
        byte[] b = new byte[16];
        new SecureRandom().nextBytes(b);
        return hex(b);
    }

    private static boolean has(File folder, String id) { return isId(id) && new File(folder, id).isDirectory(); }

    private File find(String id) {
        for (File folder : new File[] {drafts, outbox, sent}) if (has(folder, id)) return new File(folder, id);
        return null;
    }

    private boolean room() { return dir.getUsableSpace() > KEEP_FREE; }

    private static int count(File folder) { String[] all = folder.list(); return all == null ? 1000 : all.length; }

    private static long when(File f) {
        for (String name : new String[] {POST, COMMENT}) if (new File(f, name).exists()) return new File(f, name).lastModified();
        return f.lastModified();
    }

    private static long newest(File folder) {
        long most = 0;
        File[] all = folder.listFiles();
        if (all != null) for (File f : all) most = Math.max(most, when(f));
        return most;
    }

    private static File[] byAge(File folder) {
        File[] all = folder.listFiles();
        if (all == null) return new File[0];
        final java.util.Map<File, Long> at = new java.util.HashMap<>();
        for (File f : all) at.put(f, when(f));
        Arrays.sort(all, (a, b) -> Long.compare(at.get(a), at.get(b)));
        return all;
    }

    /** Newest first. */
    private static String names(File folder, String with) {
        File[] all = byAge(folder);
        StringBuilder out = new StringBuilder("[");
        for (int i = all.length - 1; i >= 0; i--) if (isId(all[i].getName()) && new File(all[i], with).exists()) out.append(out.length() > 1 ? "," : "").append('"').append(all[i].getName()).append('"');
        return out.append(']').toString();
    }

    private static boolean wipe(File f) {
        File[] inside = f.listFiles();
        if (inside != null) for (File x : inside) wipe(x);
        return f.delete() || !f.exists();
    }

    /** The newest posts keep their copy on the tablet; older ones show by name. */
    private void trim() {
        File[] all = byAge(sent);
        long size = 0;
        for (int i = all.length - 1; i >= 0; i--) {
            size += new File(all[i], MEDIA).length();
            if (all.length - i > MOST_KEPT || size > MOST_SENT) wipe(all[i]);
        }
    }

    /** A new folder with one file in it appears whole or not at all. */
    private boolean place(File to, String name, byte[] bytes) {
        File half = new File(dir, "half");
        wipe(half);
        half.mkdirs();
        return write(new File(half, name), bytes) && half.renameTo(to);
    }

    private boolean write(File file, byte[] bytes) {
        File tmp = new File(dir, file.getName() + ".tmp");
        try {
            try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(bytes); out.getFD().sync(); }
            return tmp.renameTo(file);
        } catch (IOException e) {
            return false;
        } finally {
            tmp.delete();
        }
    }

    private static String text(File file) {
        try { return file.exists() ? new String(read(file), UTF8) : ""; } catch (IOException e) { return ""; }
    }

    private static byte[] read(File file) throws IOException {
        try (DataInputStream in = new DataInputStream(new FileInputStream(file))) {
            byte[] bytes = new byte[(int) file.length()];
            in.readFully(bytes);
            return bytes;
        }
    }

    private static String quote(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (char ch : String.valueOf(s).toCharArray()) {
            if (ch < 32 || ch == '"' || ch == '\\' || ch > 126) out.append(String.format("\\u%04x", (int) ch)); else out.append(ch);
        }
        return out.append('"').toString();
    }

    private static String hex(byte[] bytes) {
        StringBuilder name = new StringBuilder();
        for (byte b : bytes) name.append(String.format("%02x", b & 0xff));
        return name.toString();
    }

    private static String sum(File file) throws IOException {
        try (InputStream in = new FileInputStream(file)) {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] part = new byte[65536];
            for (int n; (n = in.read(part)) > 0; ) d.update(part, 0, n);
            return hex(d.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String hash(byte[] bytes) {
        try {
            return hex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
