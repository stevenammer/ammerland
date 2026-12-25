package org.effort.home;

import java.io.File;

/** Driven by test/saves.test.mjs: args are a folder, a command, then its values. */
public final class SaveStoreCheck {
    public static void main(String[] args) {
        SaveStore store = new SaveStore(new File(args[0]));
        switch (args[1]) {
            case "put": System.out.print(store.put(args[2], args[3])); break;
            case "get": System.out.print(store.get(args[2])); break;
            case "remove": System.out.print(store.remove(args[2])); break;
            case "keys": System.out.print(String.join(",", store.keys())); break;
            case "unreadable": System.out.print(store.unreadable(args[2])); break;
            case "aside": System.out.print(store.aside(args[2])); break;
            case "forever":
                // Whole saves of two different sizes until killed.
                String a = "A".repeat(2_000_000), b = "B".repeat(3_000_000);
                store.put(args[2], a);
                System.out.println("go");
                for (;;) { store.put(args[2], b); store.put(args[2], a); }
            default: throw new IllegalArgumentException(args[1]);
        }
    }
}
