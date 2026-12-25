package org.effort.home;

import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;

/**
 * The backup while it is on its way out to, or in from, the file a grown-up picked. The page hands it
 * over in pieces because one huge string can fail. Plain Java, so the node tests can run it.
 */
final class BackupFile {
    static final long MOST = 200L * 1024 * 1024;
    private final File file;

    BackupFile(File file) {
        this.file = file;
    }

    synchronized boolean begin() {
        clear();
        return append("");
    }

    synchronized boolean append(String piece) {
        try (FileOutputStream out = new FileOutputStream(file, true)) {
            out.write(piece.getBytes(StandardCharsets.ISO_8859_1));
            out.getFD().sync();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    synchronized long length() {
        return file.length();
    }

    synchronized void clear() {
        file.delete();
    }

    /** One byte, one letter: the file is plain ASCII, and anything else fails the page's checksum. */
    synchronized String read(long from, int size) {
        try (RandomAccessFile in = new RandomAccessFile(file, "r")) {
            byte[] bytes = new byte[(int) Math.max(0, Math.min(size, in.length() - from))];
            in.seek(from);
            in.readFully(bytes);
            return new String(bytes, StandardCharsets.ISO_8859_1);
        } catch (IOException e) {
            return "";
        }
    }

    /** Out to the picked place. */
    synchronized boolean copyTo(OutputStream out) {
        try (InputStream in = new DataInputStream(new FileInputStream(file))) {
            return file.length() > 0 && pump(in, out, MOST);
        } catch (IOException e) {
            return false;
        }
    }

    /** In from the picked file. Anything too big to be a backup stops early and leaves nothing behind. */
    synchronized boolean copyFrom(InputStream in) {
        boolean whole = false;
        try (FileOutputStream out = new FileOutputStream(file)) {
            whole = pump(in, out, MOST);
        } catch (IOException e) {
            whole = false;
        } finally {
            if (!whole) file.delete();
        }
        return whole;
    }

    static boolean pump(InputStream in, OutputStream out, long most) throws IOException {
        byte[] buffer = new byte[65536];
        long total = 0;
        for (int n; (n = in.read(buffer)) >= 0; ) {
            if ((total += n) > most) return false;
            out.write(buffer, 0, n);
        }
        out.flush();
        return true;
    }
}
