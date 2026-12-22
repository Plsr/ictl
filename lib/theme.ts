export const THEME_STORAGE_KEY = "ictl-theme";

export const THEMES = ["light", "evening"] as const;

export type ThemeName = (typeof THEMES)[number];

export function isThemeName(value: unknown): value is ThemeName {
  return value === "light" || value === "evening";
}

export function themeFromPrefersDark(prefersDark: boolean): ThemeName {
  return prefersDark ? "evening" : "light";
}

export function resolveTheme(
  stored: string | null | undefined,
  prefersDark: boolean,
): ThemeName {
  if (isThemeName(stored)) {
    return stored;
  }
  return themeFromPrefersDark(prefersDark);
}

export function nextTheme(current: ThemeName): ThemeName {
  return current === "evening" ? "light" : "evening";
}

export function themeToggleLabel(current: ThemeName): "Paper" | "Evening" {
  return nextTheme(current) === "evening" ? "Evening" : "Paper";
}

export function themeToggleAriaLabel(current: ThemeName): string {
  return `Switch to ${themeToggleLabel(current)} theme`;
}

export function readStoredTheme(
  storage: Pick<Storage, "getItem"> | null | undefined,
): string | null {
  if (!storage) {
    return null;
  }
  try {
    return storage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeStoredTheme(
  storage: Pick<Storage, "setItem"> | null | undefined,
  theme: ThemeName,
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Restricted storage environments can throw; the in-memory theme still applies.
  }
}

export function readBrowserStoredTheme(): string | null {
  try {
    return readStoredTheme(window.localStorage);
  } catch {
    return null;
  }
}

export function writeBrowserStoredTheme(theme: ThemeName): void {
  try {
    writeStoredTheme(window.localStorage, theme);
  } catch {
    // Accessing localStorage itself can throw in restricted environments.
  }
}

export function prefersDarkScheme(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

export function readDocumentTheme(): ThemeName {
  const current = document.documentElement.dataset.theme;
  if (isThemeName(current)) {
    return current;
  }
  return resolveTheme(readBrowserStoredTheme(), prefersDarkScheme());
}

export function applyDocumentTheme(theme: ThemeName): void {
  document.documentElement.dataset.theme = theme;
}

export const THEME_INIT_SCRIPT = `(function(){try{var stored=null;try{stored=window.localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}var theme=stored==="light"||stored==="evening"?stored:(window.matchMedia("(prefers-color-scheme: dark)").matches?"evening":"light");document.documentElement.setAttribute("data-theme",theme)}catch(e){document.documentElement.setAttribute("data-theme","light")}})();`;
