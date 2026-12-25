package org.effort.home;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The movie center's one way out of the app, and the shelf where checked-out films are kept.
 * It talks to a single server fixed when the app was built. Nothing plays unless it is on the last list of
 * approved films, and nothing on the shelf plays unless every byte matched the copy the grown-up approved.
 * Plain Java, so the node tests can run it without a tablet.
 */
final class FilmLink {
    static final long MOST_ONE = 2_000_000_000L, SPARE = 1_000_000_000L, FIRST_CAP = 4_000_000_000L, MOST_CAP = 64_000_000_000L;
    private static final long OPEN_FOR = 10 * 60_000L, SHUT_FOR = 5 * 60_000L;
    private static final Charset UTF8 = Charset.forName("UTF-8");
    private static final Pattern HELD = Pattern.compile("([a-f0-9]{32})-([a-f0-9]{64})\\.film");
    private static final Pattern WANTED = Pattern.compile("([a-f0-9]{32})-([a-f0-9]{64})-([0-9]{1,10})\\.want");
    private static final Pattern INDEX = Pattern.compile("^\\{\"rev\":\"([a-f0-9]{32})\",\"index\":\"([^\"\\\\]*)\"[,}]");
    private static final Pattern ENTRY = Pattern.compile("(@?[a-f0-9]{32}) ([a-f0-9]{64}|-) ([0-9]{1,10}) ([a-f0-9]{64}|-)");

    /** status 0 means the server could not be reached; -1 means a grown-up has to unlock first. */
    static final class Reply {
        final int status;
        final String body;
        Reply(int status, String body) { this.status = status; this.body = body; }
    }

    static final class Picture {
        final String type;
        final byte[] bytes;
        Picture(String type, byte[] bytes) { this.type = type; this.bytes = bytes; }
    }

    private static final class Entry {
        final String sum, picture;
        final long size;
        Entry(String sum, long size, String picture) { this.sum = sum; this.size = size; this.picture = picture; }
    }

    interface Clock { long now(); }
    interface Room { long free(); }

    private final File dir, shelf, pictures, key, tries, list, cap;
    private final String base;
    private final SaveStore saves;
    private final Clock clock;
    private final Room room;
    private long openUntil = -1;
    private Map<String, Entry> index = new HashMap<>();
    private String rev = "00000000000000000000000000000000";
    private final Map<String, String> stage = new HashMap<>();
    private final Map<String, Integer> spoiled = new HashMap<>();

    /** clock counts up steadily and ignores the tablet's date. */
    FilmLink(File dir, String base, SaveStore saves, Clock clock, Room room) {
        this.dir = dir;
        this.base = allowed(base) ? base : null;
        this.saves = saves;
        this.clock = clock;
        this.room = room;
        shelf = new File(dir, "shelf");
        pictures = new File(dir, "pictures");
        key = new File(dir, "key");
        tries = new File(dir, "tries");
        list = new File(dir, "list");
        cap = new File(dir, "cap");
        shelf.mkdirs();
        pictures.mkdirs();
        try { if (list.exists()) learn(new String(read(list), UTF8)); } catch (IOException e) { /* no list: nothing plays until the server is reached */ }
        // Cut off between finishing a film and crossing it off: it is simply done.
        for (File f : files(shelf)) { Matcher m = WANTED.matcher(f.getName()); if (m.matches() && film(m.group(1), m.group(2)).exists()) f.delete(); }
    }

    static boolean allowed(String base) {
        // The second form is for tests on a computer. The app itself refuses anything but https.
        return base != null && (base.matches("https://[a-z0-9.-]+(:[0-9]{1,5})?") || base.matches("http://127\\.0\\.0\\.1:[0-9]{1,5}"));
    }

    // ---------- what the pages may do without a PIN ----------
    synchronized String state() {
        StringBuilder out = new StringBuilder("{\"ready\":" + (base != null) + ",\"paired\":" + (base != null && key.exists()) + ",\"open\":" + isOpen()
                + ",\"cap\":" + capNow() + ",\"used\":" + used() + ",\"free\":" + Math.max(0, room.free() - SPARE) + ",\"rev\":\"" + rev + "\",\"shelf\":{");
        boolean first = true;
        for (Map.Entry<String, long[]> e : shelfNow().entrySet()) {
            String s = e.getValue()[0] == e.getValue()[1] && e.getValue()[2] == 1 ? "here" : stage.containsKey(e.getKey()) ? stage.get(e.getKey()) : "waiting";
            out.append(first ? "" : ",").append("\"").append(e.getKey()).append("\":{\"have\":").append(e.getValue()[0]).append(",\"size\":").append(e.getValue()[1]).append(",\"stage\":\"").append(s).append("\"}");
            first = false;
        }
        return out.append("}}").toString();
    }

    /** The last list the server gave, so the films she has still open with no wifi. */
    synchronized String list() {
        try { return list.exists() ? new String(read(list), UTF8) : ""; } catch (IOException e) { return ""; }
    }

    /** Checks a film out. "" when it's on its way, or why not: gone, big, full. */
    synchronized String rent(String id) {
        Entry e = isId(id) ? index.get(id) : null;
        if (e == null || e.sum.equals("-") || base == null || !key.exists()) return "gone";
        if (film(id, e.sum).exists()) return "";
        if (e.size > MOST_ONE || e.size < 1) return "big";
        File want = new File(shelf, id + "-" + e.sum + "-" + e.size + ".want");
        spoiled.remove(id);
        if (want.exists()) { stage.put(id, "waiting"); return ""; }
        // The whole film is counted before the first byte comes, so two at once can't go past the limit.
        if (used() + e.size > capNow() || pending() + e.size > room.free() - SPARE) return "full";
        try { if (!want.createNewFile()) return "full"; } catch (IOException x) { return "full"; }
        stage.put(id, "waiting");
        return "";
    }

    /** Returns a film. Its space is free again as soon as this says true. */
    synchronized boolean giveBack(String id) {
        if (!isId(id)) return false;
        boolean gone = true;
        for (File f : files(shelf)) if (f.getName().startsWith(id + "-")) gone &= f.delete();
        stage.remove(id);
        spoiled.remove(id);
        return gone;
    }

    synchronized boolean wants() {
        for (File f : files(shelf)) { Matcher m = WANTED.matcher(f.getName()); if (m.matches() && !"broken".equals(stage.get(m.group(1)))) return true; }
        return false;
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

    synchronized boolean setCap(String bytes) {
        if (!isOpen() || bytes == null || !bytes.matches("[0-9]{1,11}") || Long.parseLong(bytes) > MOST_CAP) return false;
        return write(cap, bytes.getBytes(UTF8));
    }

    /** For "Make it new": every film on the tablet goes. The connection stays. */
    synchronized boolean clear() {
        if (!isOpen()) return false;
        boolean gone = true;
        for (File f : files(shelf)) gone &= f.delete();
        stage.clear();
        spoiled.clear();
        return gone;
    }

    /** Leaves no list behind, so nothing can be shown or played until a grown-up joins it again. */
    synchronized boolean unpair() {
        if (!isOpen() || !(key.delete() || !key.exists())) return false;
        boolean gone = clear() && (list.delete() || !list.exists());
        for (File f : files(pictures)) gone &= f.delete();
        index = new HashMap<>();
        rev = "00000000000000000000000000000000";
        return gone;
    }

    // ---------- the network, never on the screen's thread ----------
    Reply join(String code) {
        if (!isOpen()) return new Reply(-1, "");
        if (code == null || !code.matches("[A-Z0-9]{10}")) return new Reply(400, "");
        Reply r = call("POST", "/films/join", ("{\"code\":\"" + code + "\"}").getBytes(UTF8), false, 20000);
        if (r.status != 200) return r;
        Matcher m = Pattern.compile("^\\{\"key\":\"([A-Za-z0-9_-]{20,64})\"\\}$").matcher(r.body);
        // The key stays here; the page only hears that it worked.
        return m.find() && write(key, m.group(1).getBytes(UTF8)) ? new Reply(200, "{}") : new Reply(500, "");
    }

    Reply refresh() { return take(call("GET", "/films/list", null, true, 20000)); }

    /** Answers when something changes on the server, or after about half a minute. */
    Reply watch() { return take(call("GET", "/films/wait/" + rev, null, true, 45000)); }

    private Reply take(Reply r) {
        // Shut out by a grown-up: what was approved for this tablet no longer is.
        if (r.status == 401) synchronized (this) { if (key.exists()) { list.delete(); index = new HashMap<>(); rev = "00000000000000000000000000000000"; tidy(); } }
        if (r.status != 200 || r.body.equals("{\"same\":true}")) return r;
        synchronized (this) {
            if (!learn(r.body)) return new Reply(0, "");
            tidy();
            // If it can't be kept, the old list must not come back after a restart.
            if (!write(list, r.body.getBytes(UTF8))) list.delete();
        }
        return new Reply(200, "{\"changed\":true}");
    }

    private boolean learn(String body) {
        Matcher m = INDEX.matcher(body);
        if (!m.find()) return false;
        Map<String, Entry> next = new HashMap<>();
        if (!m.group(2).isEmpty()) for (String part : m.group(2).split(";", -1)) {
            Matcher e = ENTRY.matcher(part);
            if (!e.matches()) return false;
            next.put(e.group(1), new Entry(e.group(2), Long.parseLong(e.group(3)), e.group(4)));
        }
        index = next;
        rev = m.group(1);
        return true;
    }

    /** A film no longer approved, or changed since, leaves the shelf. */
    private void tidy() {
        for (File f : files(shelf)) {
            String n = f.getName();
            Entry e = n.length() > 97 ? index.get(n.substring(0, 32)) : null;
            if (e == null || !n.substring(33, 97).equals(e.sum)) { f.delete(); if (n.length() > 32) stage.remove(n.substring(0, 32)); }
        }
        java.util.Set<String> kept = new java.util.HashSet<>();
        for (Entry e : index.values()) kept.add(e.picture);
        for (File f : files(pictures)) if (!kept.contains(f.getName())) f.delete();
    }

    Reply all() { return isOpen() ? call("GET", "/films/all", null, true, 60000) : new Reply(-1, ""); }

    Reply approve(String id, String print, boolean yes) {
        if (!isOpen()) return new Reply(-1, "");
        if (!isId(id) || (yes && (print == null || !print.matches("[a-f0-9]{64}")))) return new Reply(400, "");
        Reply r = call("POST", "/films/approve", ("{\"id\":\"" + id + "\",\"print\":\"" + (yes ? print : "") + "\",\"yes\":" + yes + "}").getBytes(UTF8), true, 60000);
        if (r.status == 200 && !yes) synchronized (this) { index.remove(id); giveBack(id); }
        return r;
    }

    /** One try at every film on its way. A dropped connection leaves what came, and the next try carries on from there. */
    void carry() {
        for (File f : files(shelf)) {
            Matcher m = WANTED.matcher(f.getName());
            if (m.matches()) bring(m.group(1), m.group(2), Long.parseLong(m.group(3)), f);
        }
    }

    private void bring(String id, String sum, long size, File want) {
        File part = new File(shelf, id + "-" + sum + ".part");
        synchronized (this) { if (!want.exists() || "broken".equals(stage.get(id))) return; }
        if (part.length() > size) part.delete();
        if (part.length() < size) {
            HttpURLConnection c = null;
            try {
                long have = part.length();
                c = open("/films/film/" + id, 20000);
                c.setRequestProperty("Range", "bytes=" + have + "-");
                int status = c.getResponseCode();
                if (status == 404 || status == 401) { stage(id, "gone"); return; }
                String range = c.getHeaderField("Content-Range");
                if (status != 206 || !("\"" + sum + "\"").equals(c.getHeaderField("ETag")) || range == null || !range.equals("bytes " + have + "-" + (size - 1) + "/" + size)) { stage(id, "waiting"); return; }
                stage(id, "coming");
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part, true)) {
                    byte[] b = new byte[65536];
                    for (int n; have < size && (n = in.read(b, 0, (int) Math.min(b.length, size - have))) > 0; have += n) {
                        synchronized (this) {
                            if (!want.exists()) break;
                            if (room.free() < SPARE / 2) { stage(id, "full"); return; }
                        }
                        out.write(b, 0, n);
                    }
                    out.getFD().sync();
                }
            } catch (IOException | RuntimeException e) {
                stage(id, "waiting");
            } finally {
                if (c != null) c.disconnect();
                synchronized (this) { if (!want.exists()) { part.delete(); stage.remove(id); } }
            }
        }
        if (!want.exists() || part.length() != size) { if (want.exists() && !"full".equals(stage.get(id))) stage(id, "waiting"); return; }
        stage(id, "checking");
        String got;
        try { got = sumOf(part); } catch (IOException e) { stage(id, "waiting"); return; }
        synchronized (this) {
            if (!want.exists()) { part.delete(); return; }
            if (got.equals(sum) && part.renameTo(film(id, sum))) { want.delete(); stage.remove(id); spoiled.remove(id); return; }
            // Not the film that was approved: thrown away, tried once more, then left for a grown-up.
            part.delete();
            int n = (spoiled.containsKey(id) ? spoiled.get(id) : 0) + 1;
            spoiled.put(id, n);
            stage.put(id, n > 1 ? "broken" : "waiting");
        }
    }

    private synchronized void stage(String id, String now) { stage.put(id, now); }

    // ---------- playing ----------
    /** The whole film from its first byte, from the shelf if it's there or else from home. null when it may not play. */
    InputStream play(String id) {
        Entry e;
        synchronized (this) {
            e = isId(id) ? index.get(id) : null;
            if (e == null || e.sum.equals("-")) return null;
            File kept = film(id, e.sum);
            try { if (kept.exists()) return new FileInputStream(kept); } catch (IOException x) { return null; }
            if (base == null || !key.exists() || e.size > MOST_ONE) return null;
        }
        return new HomeStream(id, e.sum, e.size);
    }

    /** Skipping costs nothing until the first read, which then asks the server for that place in the film. */
    private final class HomeStream extends InputStream {
        private final String id, sum;
        private final long size;
        private long at;
        private HttpURLConnection line;
        private InputStream in;

        HomeStream(String id, String sum, long size) { this.id = id; this.sum = sum; this.size = size; }

        @Override public int available() { return (int) (size - at); }

        @Override public long skip(long n) throws IOException {
            if (n <= 0) return 0;
            long go = Math.min(n, size - at);
            if (in != null) hang();
            at += go;
            return go;
        }

        @Override public int read() throws IOException {
            byte[] one = new byte[1];
            return read(one, 0, 1) < 0 ? -1 : one[0] & 0xff;
        }

        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (at >= size) return -1;
            if (len == 0) return 0;
            if (in == null) {
                line = FilmLink.this.open("/films/film/" + id, 20000);
                line.setRequestProperty("Range", "bytes=" + at + "-");
                if (line.getResponseCode() != 206 || !("\"" + sum + "\"").equals(line.getHeaderField("ETag"))
                        || !("bytes " + at + "-" + (size - 1) + "/" + size).equals(line.getHeaderField("Content-Range"))) { hang(); throw new IOException("not that film"); }
                in = line.getInputStream();
            }
            int n = in.read(b, off, (int) Math.min(len, size - at));
            if (n < 0) { hang(); throw new IOException("cut off"); }
            at += n;
            return n;
        }

        private void hang() { if (line != null) line.disconnect(); line = null; in = null; }

        @Override public void close() { hang(); }
    }

    /** A poster or a face. The grown-up's list has more of them than hers, and those need the PIN. */
    Picture picture(String id, boolean all) {
        if (!isId(id)) return null;
        if (all) return isOpen() ? fetchPicture("/films/all/picture/" + id, null) : null;
        Entry e;
        synchronized (this) { e = index.get(id); if (e == null) e = index.get("@" + id); }
        if (e == null || e.picture.equals("-")) return null;
        File kept = new File(pictures, e.picture);
        try {
            if (kept.exists()) { byte[] b = read(kept); if (hash(b).equals(e.picture)) return new Picture(typeOf(b), b); kept.delete(); }
        } catch (IOException x) { /* fetched again below */ }
        Picture p = fetchPicture("/films/picture/" + id, e.picture);
        if (p != null) synchronized (this) { write(kept, p.bytes); }
        return p;
    }

    private Picture fetchPicture(String path, String sum) {
        if (base == null || !key.exists()) return null;
        HttpURLConnection c = null;
        try {
            c = open(path, 20000);
            if (c.getResponseCode() != 200) return null;
            byte[] b = drain(c.getInputStream(), 1_000_000);
            return b == null || typeOf(b) == null || (sum != null && !hash(b).equals(sum)) ? null : new Picture(typeOf(b), b);
        } catch (IOException | RuntimeException e) { return null; } finally { if (c != null) c.disconnect(); }
    }

    private static String typeOf(byte[] b) {
        if (b.length < 13) return null;
        if ((b[0] & 0xff) == 0xff && (b[1] & 0xff) == 0xd8) return "image/jpeg";
        if ((b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        return b[0] == 'R' && b[1] == 'I' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' ? "image/webp" : null;
    }

    private HttpURLConnection open(String path, int patience) throws IOException {
        if (base == null) throw new IOException("no server");
        HttpURLConnection c = (HttpURLConnection) new URL(base + path).openConnection(java.net.Proxy.NO_PROXY);
        c.setInstanceFollowRedirects(false); // never handed on to another address
        c.setConnectTimeout(8000);
        c.setReadTimeout(patience);
        c.setUseCaches(false);
        c.setRequestProperty("User-Agent", "films");
        c.setRequestProperty("Accept-Encoding", "identity");
        if (key.exists()) c.setRequestProperty("Authorization", "Bearer " + new String(read(key), UTF8));
        return c;
    }

    private Reply call(String method, String path, byte[] body, boolean signed, int patience) {
        if (base == null) return new Reply(0, "");
        if (signed && !key.exists()) return new Reply(401, "");
        HttpURLConnection c = null;
        try {
            c = open(path, patience);
            c.setRequestMethod(method);
            if (body != null) {
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(body.length);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream out = c.getOutputStream()) { out.write(body); }
            }
            int status = c.getResponseCode();
            String type = c.getContentType();
            // A hotel sign-in page or anything else that isn't our server counts as not reached.
            if (type == null || !type.startsWith("application/json") || (status >= 300 && status < 400)) return new Reply(0, "");
            InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
            byte[] all = in == null ? new byte[0] : drain(in, 6_000_000);
            return all == null ? new Reply(0, "") : new Reply(status, new String(all, UTF8));
        } catch (IOException | RuntimeException e) {
            return new Reply(0, "");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static byte[] drain(InputStream in, int most) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] part = new byte[16384];
        for (int n; (n = in.read(part)) > 0; ) { out.write(part, 0, n); if (out.size() > most) return null; }
        return out.toByteArray();
    }

    // ---------- the shelf ----------
    private File film(String id, String sum) { return new File(shelf, id + "-" + sum + ".film"); }

    private static File[] files(File folder) { File[] all = folder.listFiles(); return all == null ? new File[0] : all; }

    /** id to {bytes here, bytes in all, 1 when finished}. */
    private Map<String, long[]> shelfNow() {
        Map<String, long[]> out = new LinkedHashMap<>();
        for (File f : files(shelf)) {
            Matcher h = HELD.matcher(f.getName()), w = WANTED.matcher(f.getName());
            if (h.matches()) out.put(h.group(1), new long[] {f.length(), f.length(), 1});
            else if (w.matches() && !film(w.group(1), w.group(2)).exists()) out.put(w.group(1), new long[] {new File(shelf, w.group(1) + "-" + w.group(2) + ".part").length(), Long.parseLong(w.group(3)), 0});
        }
        return out;
    }

    private long used() { long n = 0; for (long[] v : shelfNow().values()) n += v[1]; return n; }

    /** Room already promised to films on their way. */
    private long pending() { long n = 0; for (long[] v : shelfNow().values()) n += v[1] - v[0]; return n; }

    private long capNow() {
        try { return cap.exists() ? Long.parseLong(new String(read(cap), UTF8)) : FIRST_CAP; } catch (IOException | RuntimeException e) { return 0; }
    }

    // ---------- files ----------
    private static boolean isId(String id) { return id != null && id.matches("[a-f0-9]{32}"); }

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

    private static byte[] read(File file) throws IOException {
        try (DataInputStream in = new DataInputStream(new FileInputStream(file))) {
            byte[] bytes = new byte[(int) file.length()];
            in.readFully(bytes);
            return bytes;
        }
    }

    private static String sumOf(File file) throws IOException {
        try (FileInputStream in = new FileInputStream(file)) { return digest(in); }
    }

    private static String hash(byte[] bytes) {
        try { return digest(new ByteArrayInputStream(bytes)); } catch (IOException e) { throw new IllegalStateException(e); }
    }

    private static String digest(InputStream in) throws IOException {
        try {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] part = new byte[131072];
            for (int n; (n = in.read(part)) > 0; ) d.update(part, 0, n);
            StringBuilder name = new StringBuilder();
            for (byte b : d.digest()) name.append(String.format("%02x", b & 0xff));
            return name.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
