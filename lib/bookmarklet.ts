export const ICTL_FALLBACK_ORIGIN = "https://ictl.vercel.app";
export const BOOKMARKLET_LABEL = "Save to ictl";

/** http(s) origin for bookmarklet links, or the production fallback. */
export function bookmarkletOrigin(origin: string | null | undefined): string {
  if (typeof origin !== "string" || origin.trim().length === 0) {
    return ICTL_FALLBACK_ORIGIN;
  }

  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return ICTL_FALLBACK_ORIGIN;
    }
    if (parsed.username || parsed.password) {
      return ICTL_FALLBACK_ORIGIN;
    }
    return parsed.origin;
  } catch {
    return ICTL_FALLBACK_ORIGIN;
  }
}

/**
 * javascript: URL that opens ictl's /save route for the current page.
 * Built as a string so the setup page can assign it without putting
 * javascript: in React href props.
 */
export function bookmarkletHref(origin: string | null | undefined): string {
  const saveOrigin = bookmarkletOrigin(origin);
  const source = [
    "(function(){",
    `var o=${JSON.stringify(saveOrigin)};`,
    "window.open(o+'/save?url='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title),'_blank');",
    "})();",
  ].join("");
  return `javascript:${source}`;
}
