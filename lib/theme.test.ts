import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";
import {
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  isThemeName,
  nextTheme,
  themeToggleAriaLabel,
  themeToggleLabel,
  readStoredTheme,
  resolveTheme,
  themeFromPrefersDark,
  writeStoredTheme,
  type ThemeName,
} from "./theme";

function runThemeInitScript({
  stored = null,
  prefersDark,
  storageThrows = false,
}: {
  stored?: string | null;
  prefersDark: boolean;
  storageThrows?: boolean;
}): string | undefined {
  const documentElement = {
    dataset: {} as { theme?: string },
    setAttribute(name: string, value: string) {
      if (name === "data-theme") {
        this.dataset.theme = value;
      }
    },
  };

  vm.runInNewContext(THEME_INIT_SCRIPT, {
    window: {
      localStorage: {
        getItem(key: string) {
          if (storageThrows) {
            throw new Error("blocked");
          }
          return key === THEME_STORAGE_KEY ? stored : null;
        },
      },
      matchMedia(query: string) {
        return {
          matches:
            query === "(prefers-color-scheme: dark)" ? prefersDark : false,
        };
      },
    },
    document: { documentElement },
  });

  return documentElement.dataset.theme;
}

function assertTheme(actual: string | undefined, expected: ThemeName) {
  assert.equal(actual, expected);
}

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

describe("themeToggleLabel", () => {
  it("shows the destination mode rather than the current theme", () => {
    assert.equal(themeToggleLabel("light"), "Evening");
    assert.equal(themeToggleLabel("evening"), "Paper");
    assert.equal(themeToggleAriaLabel("light"), "Switch to Evening theme");
    assert.equal(themeToggleAriaLabel("evening"), "Switch to Paper theme");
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
  it("uses a valid saved light or evening choice", () => {
    assertTheme(
      runThemeInitScript({ stored: "light", prefersDark: true }),
      "light",
    );
    assertTheme(
      runThemeInitScript({ stored: "evening", prefersDark: false }),
      "evening",
    );
  });

  it("falls back to the system preference when the stored value is invalid", () => {
    assertTheme(
      runThemeInitScript({ stored: "dark", prefersDark: false }),
      "light",
    );
    assertTheme(
      runThemeInitScript({ stored: "system", prefersDark: true }),
      "evening",
    );
  });

  it("uses the system preference when nothing is stored", () => {
    assertTheme(runThemeInitScript({ stored: null, prefersDark: true }), "evening");
    assertTheme(runThemeInitScript({ stored: null, prefersDark: false }), "light");
  });

  it("falls back to the system preference when localStorage throws", () => {
    assert.doesNotThrow(() => {
      assertTheme(
        runThemeInitScript({ prefersDark: true, storageThrows: true }),
        "evening",
      );
    });
    assert.doesNotThrow(() => {
      assertTheme(
        runThemeInitScript({ prefersDark: false, storageThrows: true }),
        "light",
      );
    });
  });

  it("stays CSP-clean", () => {
    assert.doesNotMatch(THEME_INIT_SCRIPT, /eval\(|new Function|javascript:/);
  });
});
