package org.effort.home;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.util.Base64;

/** Driven by the channel tests: args are a folder and a server; each line in is a command and base64 words, each line out one base64 answer. */
public final class ChannelLinkCheck {
    static long time = 1_000_000;

    public static void main(String[] args) throws Exception {
        SaveStore saves = new SaveStore(new File(args[0], "saves"));
        ChannelLink link = new ChannelLink(new File(args[0], "channel"), args[1], saves, () -> time);
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        for (String line; (line = in.readLine()) != null; ) {
            String[] w = line.split(" ", -1);
            for (int i = 1; i < w.length; i++) w[i] = new String(Base64.getDecoder().decode(w[i]), "UTF-8");
            String a = w.length > 1 ? w[1] : null;
            boolean on = w.length > 2 && w[2].equals("true");
            Object out;
            switch (w[0]) {
                case "save": out = saves.put(a, w[2]); break;
                case "pass": time += Long.parseLong(a); out = "ok"; break;
                case "restart": time = 1000; link = new ChannelLink(new File(args[0], "channel"), args[1], saves, () -> time); out = "ok"; break;
                case "state": out = link.state(); break;
                case "seen": out = link.seen(); break;
                case "waiting": out = link.waiting(); break;
                case "draft": out = link.draft(a); break;
                case "redraft": out = link.redraft(a, w[2]); break;
                case "append": out = link.append(a, w[2], Base64.getDecoder().decode(w[3])); break;
                case "uncut": out = link.uncut(a); break;
                case "item": out = link.item(a); break;
                case "reply": out = link.reply(a); break;
                case "bytes": out = Base64.getEncoder().encodeToString(link.bytes(a, Long.parseLong(w[2]))); break;
                case "publish": out = link.publish(a, w[2]); break;
                case "say": out = link.say(a); break;
                case "drop": out = link.drop(a); break;
                case "takeBack": out = link.takeBack(a, w[2]); break;
                case "forget": out = link.forget(a); break;
                case "unlock": out = link.unlock(a); break;
                case "lock": link.lock(); out = "ok"; break;
                case "clear": out = link.clear(); break;
                case "unpair": out = link.unpair(); break;
                case "allowed": out = ChannelLink.allowed(a); break;
                case "pair": out = say(link.pair(a)); break;
                case "send": out = say(link.send()); break;
                case "feed": out = say(link.feed()); break;
                case "heart": out = say(link.heart(a, on)); break;
                case "title": out = say(link.title(a)); break;
                case "review": out = say(link.review()); break;
                case "pause": out = say(link.pause(on)); break;
                case "invite": out = say(link.invite(a)); break;
                case "again": out = say(link.again(a)); break;
                case "uninvite": out = say(link.uninvite(a)); break;
                case "revoke": out = say(link.revoke(a)); break;
                case "removePost": out = say(link.removePost(a)); break;
                case "removeComment": out = say(link.removeComment(a)); break;
                default: throw new IllegalArgumentException(w[0]);
            }
            System.out.println(Base64.getEncoder().encodeToString(String.valueOf(out).getBytes("UTF-8")));
        }
    }

    private static String say(ChannelLink.Reply r) { return r.status + " " + r.body; }
}
