import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  isThemeName,
  nextTheme,
  readStoredTheme,
  resolveTheme,
  themeFromPrefersDark,
  writeStoredTheme,
} from "./theme";

describe("isThemeName", () => {
  it("accepts light and evening only", () => {
    assert.equal(isThemeName("light"), true);
    assert.equal(isThemeName("evening"), true);
    assert.equal(isThemeName("dark"), false);
    assert.equal(isThemeName(""), false);
    assert.equal(isThemeName(null), false);
  });
});

describe("themeFromPrefersDark", () => {
  it("maps the system preference to evening or light", () => {
    assert.equal(themeFromPrefersDark(true), "evening");
    assert.equal(themeFromPrefersDark(false), "light");
  });
});

describe("resolveTheme", () => {
  it("uses a valid stored value", () => {
    assert.equal(resolveTheme("light", true), "light");
    assert.equal(resolveTheme("evening", false), "evening");
  });

  it("falls back to the system preference when nothing is stored", () => {
    assert.equal(resolveTheme(null, true), "evening");
    assert.equal(resolveTheme(undefined, false), "light");
    assert.equal(resolveTheme("", true), "evening");
  });

  it("ignores an invalid stored value and uses the system preference", () => {
    assert.equal(resolveTheme("dark", false), "light");
    assert.equal(resolveTheme("system", true), "evening");
    assert.equal(resolveTheme("LIGHT", false), "light");
  });
});

describe("nextTheme", () => {
  it("toggles between light and evening", () => {
    assert.equal(nextTheme("light"), "evening");
    assert.equal(nextTheme("evening"), "light");
  });
});

describe("theme storage", () => {
  it("reads and writes the persisted theme", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem(key: string) {
        return store.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        store.set(key, value);
      },
    };

    writeStoredTheme(storage, "evening");
    assert.equal(readStoredTheme(storage), "evening");
    assert.equal(store.get(THEME_STORAGE_KEY), "evening");
  });

  it("returns null when storage is missing or throws", () => {
    assert.equal(readStoredTheme(null), null);
    assert.equal(
      readStoredTheme({
        getItem() {
          throw new Error("blocked");
        },
      }),
      null,
    );
  });

  it("swallows write failures from restricted storage", () => {
    assert.doesNotThrow(() => {
      writeStoredTheme(
        {
          setItem() {
            throw new Error("blocked");
          },
        },
        "light",
      );
    });
    assert.doesNotThrow(() => {
      writeStoredTheme(null, "evening");
    });
  });
});

describe("THEME_INIT_SCRIPT", () => {
  it("resolves stored, invalid, and system values before paint", () => {
    assert.match(THEME_INIT_SCRIPT, new RegExp(THEME_STORAGE_KEY));
    assert.match(THEME_INIT_SCRIPT, /prefers-color-scheme: dark/);
    assert.match(THEME_INIT_SCRIPT, /evening/);
    assert.match(THEME_INIT_SCRIPT, /light/);
    assert.match(THEME_INIT_SCRIPT, /localStorage/);
    assert.doesNotMatch(THEME_INIT_SCRIPT, /eval\(|new Function|javascript:/);
  });
});
