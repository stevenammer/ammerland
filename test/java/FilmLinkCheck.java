package org.effort.home;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.util.Base64;

/** Driven by the film tests: args are a folder and a server; each line in is a command and base64 words, each line out one base64 answer. */
public final class FilmLinkCheck {
    static long time = 1_000_000, free = 50_000_000_000L;
    static FilmLink link;
    static SaveStore saves;
    static String[] args;

    static void start() { link = new FilmLink(new File(args[0], "films"), args[1], saves, () -> time, () -> free); }

    public static void main(String[] a0) throws Exception {
        args = a0;
        saves = new SaveStore(new File(args[0], "saves"));
        start();
        Thread carrier = new Thread(() -> { for (;;) { try { FilmLink now = link; if (now.wants()) now.carry(); Thread.sleep(60); } catch (InterruptedException e) { return; } } });
        carrier.setDaemon(true);
        if (args.length > 2) carrier.start();
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        for (String line; (line = in.readLine()) != null; ) {
            String[] w = line.split(" ", -1);
            for (int i = 1; i < w.length; i++) w[i] = new String(Base64.getDecoder().decode(w[i]), "UTF-8");
            String a = w.length > 1 ? w[1] : null, b = w.length > 2 ? w[2] : null;
            if (w[0].equals("watch")) { // may take a while, so it answers beside the others
                Thread t = new Thread(() -> say("watch", link.watch())); t.setDaemon(true); t.start(); continue;
            }
            Object out;
            switch (w[0]) {
                case "save": out = saves.put(a, b); break;
                case "pass": time += Long.parseLong(a); out = "ok"; break;
                case "free": free = Long.parseLong(a); out = "ok"; break;
                case "restart": time = 1000; start(); out = "ok"; break;
                case "state": out = link.state(); break;
                case "list": out = link.list(); break;
                case "rent": out = link.rent(a); break;
                case "giveBack": out = link.giveBack(a); break;
                case "carry": link.carry(); out = "ok"; break;
                case "unlock": out = link.unlock(a); break;
                case "lock": link.lock(); out = "ok"; break;
                case "cap": out = link.setCap(a); break;
                case "clear": out = link.clear(); break;
                case "unpair": out = link.unpair(); break;
                case "allowed": out = FilmLink.allowed(a); break;
                case "join": out = words(link.join(a)); break;
                case "refresh": out = words(link.refresh()); break;
                case "all": out = words(link.all()); break;
                case "approve": out = words(link.approve(a, b, w[3].equals("true"))); break;
                case "picture": { FilmLink.Picture p = link.picture(a, "true".equals(b)); out = p == null ? "none" : p.type + " " + Base64.getEncoder().encodeToString(p.bytes); break; }
                case "play": { // the way a web view reads: skip to the place, then take some
                    InputStream film = link.play(a);
                    if (film == null) { out = "none"; break; }
                    long total = film.available(), at = Long.parseLong(b), to = Long.parseLong(w[3]), left = at;
                    try {
                        while (left > 0) { long n = film.skip(left); if (n <= 0) break; left -= n; }
                        byte[] got = new byte[(int) Math.max(0, Math.min(to, total) - at)];
                        int have = 0;
                        for (int n; have < got.length && (n = film.read(got, have, got.length - have)) > 0; ) have += n;
                        out = total + " " + Base64.getEncoder().encodeToString(java.util.Arrays.copyOf(got, have));
                    } catch (java.io.IOException e) { out = "cut"; } finally { film.close(); }
                    break;
                }
                default: throw new IllegalArgumentException(w[0]);
            }
            print("answer", String.valueOf(out));
        }
    }

    static String words(FilmLink.Reply r) { return r.status + " " + r.body; }
    static void say(String to, FilmLink.Reply r) { try { print(to, words(r)); } catch (Exception e) { throw new IllegalStateException(e); } }
    static synchronized void print(String to, String text) throws Exception { System.out.println(to + " " + Base64.getEncoder().encodeToString(text.getBytes("UTF-8"))); }
}
