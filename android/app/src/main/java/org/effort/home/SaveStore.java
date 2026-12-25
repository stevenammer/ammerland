package org.effort.home;

import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * One file per save, in the app's private folder. A new copy is written beside the old one,
 * forced to disk, read back, and only then renamed over it, so a file is always a whole save.
 * Plain Java, so the node tests can run it without a tablet.
 */
final class SaveStore {
    private final File dir;

    SaveStore(File dir) {
        this.dir = dir;
    }

    synchronized boolean put(String key, String value) {
        File tmp = null;
        try {
            dir.mkdirs();
            byte[] name = key.getBytes(StandardCharsets.UTF_8);
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            DataOutputStream data = new DataOutputStream(buffer);
            data.writeInt(name.length);
            data.write(name);
            data.write(value.getBytes(StandardCharsets.UTF_8));
            byte[] bytes = buffer.toByteArray();
            File file = file(key);
            tmp = new File(dir, file.getName() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(bytes);
                out.getFD().sync();
            }
            return Arrays.equals(bytes, bytesOf(tmp)) && tmp.renameTo(file);
        } catch (IOException e) {
            return false;
        } finally {
            if (tmp != null) tmp.delete();
        }
    }

    synchronized String get(String key) {
        String[] entry = read(file(key));
        return entry == null ? null : entry[1];
    }

    /** There is a file for this save, and it will not open. Not the same as having no save. */
    synchronized boolean unreadable(String key) {
        File file = file(key);
        return file.exists() && read(file) == null;
    }

    /** Moves a file that will not open out of the way, so nothing is written over it. */
    synchronized boolean aside(String key) {
        File file = file(key);
        return file.renameTo(new File(dir, file.getName() + "." + System.currentTimeMillis() + ".bad"));
    }

    synchronized boolean remove(String key) {
        File file = file(key);
        return file.delete() || !file.exists();
    }

    synchronized List<String> keys() {
        List<String> keys = new ArrayList<>();
        File[] files = dir.listFiles();
        if (files == null) return keys;
        for (File file : files) {
            if (file.getName().endsWith(".tmp") || file.getName().endsWith(".bad")) continue;
            String[] entry = read(file);
            if (entry != null) keys.add(entry[0]);
        }
        return keys;
    }

    private static String[] read(File file) {
        try {
            byte[] bytes = bytesOf(file);
            int length = new DataInputStream(new ByteArrayInputStream(bytes)).readInt();
            return new String[] {
                    new String(bytes, 4, length, StandardCharsets.UTF_8),
                    new String(bytes, 4 + length, bytes.length - 4 - length, StandardCharsets.UTF_8)};
        } catch (IOException | IndexOutOfBoundsException e) {
            return null;
        }
    }

    // Not java.nio.file, which older tablets lack.
    private static byte[] bytesOf(File file) throws IOException {
        try (DataInputStream in = new DataInputStream(new FileInputStream(file))) {
            byte[] bytes = new byte[(int) file.length()];
            in.readFully(bytes);
            return bytes;
        }
    }

    private File file(String key) {
        try {
            StringBuilder name = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8))) {
                name.append(String.format("%02x", b & 0xff));
            }
            return new File(dir, name.toString());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
