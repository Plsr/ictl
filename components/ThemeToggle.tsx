"use client";

import {
  applyDocumentTheme,
  nextTheme,
  readDocumentTheme,
  writeBrowserStoredTheme,
} from "@/lib/theme";

export function ThemeToggle() {
  const toggle = () => {
    const theme = nextTheme(readDocumentTheme());
    applyDocumentTheme(theme);
    writeBrowserStoredTheme(theme);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex min-h-11 items-center rounded-md px-2 py-1.5 text-sm text-muted hover:bg-surface hover:text-foreground"
      aria-label="Toggle Light or Evening theme"
    >
      <span className="dark:hidden">Evening</span>
      <span className="hidden dark:inline">Light</span>
    </button>
  );
}
