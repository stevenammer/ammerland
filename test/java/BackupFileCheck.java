package org.effort.home;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;

/** Driven by test/backup.test.mjs. */
public final class BackupFileCheck {
    static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError(what);
    }

    public static void main(String[] args) throws IOException {
        File place = new File(args[0], "piece");
        BackupFile file = new BackupFile(place);
        check(file.length() == 0 && file.read(0, 10).isEmpty(), "nothing yet");
        check(!file.copyTo(new ByteArrayOutputStream()), "nothing to send");
        check(file.begin() && file.append("abc") && file.append("defg"), "written");
        check(file.read(2, 3).equals("cde") && file.read(5, 100).equals("fg") && file.read(99, 5).isEmpty(), "read in pieces");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        check(file.copyTo(out) && out.toString().equals("abcdefg"), "sent whole");
        check(file.begin() && file.length() == 0, "a new one starts empty");
        check(file.copyFrom(new ByteArrayInputStream("xyz".getBytes())) && file.read(0, 9).equals("xyz"), "taken in");
        check(!file.copyFrom(new java.io.InputStream() {
            private int n;
            @Override public int read() throws IOException { if (n++ > 5) throw new IOException("card pulled out"); return 'a'; }
        }) && file.length() == 0, "half a file is not kept");
        check(!BackupFile.pump(new ByteArrayInputStream(new byte[100]), new ByteArrayOutputStream(), 99), "too big stops");
        check(!new BackupFile(new File(args[0], "no/such/folder")).begin(), "nowhere to write");
        System.out.print("ok");
    }
}
