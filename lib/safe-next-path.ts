const BASE = "http://ictl.local";

/**
 * A same-origin path safe to use after sign-in.
 * Rejects absolute URLs, protocol-relative paths, and backslash tricks.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  if (value.length === 0 || value.length > 2048) {
    return null;
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return null;
  }
  if (value.includes("\\") || hasControlChar(value)) {
    return null;
  }

  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (
    !decoded.startsWith("/") ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    decoded.includes("://") ||
    hasControlChar(decoded)
  ) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.username || url.password || url.hostname !== "ictl.local" || url.protocol !== "http:") {
    return null;
  }

  const next = `${url.pathname}${url.search}${url.hash}`;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return null;
  }
  return next;
}

function hasControlChar(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}
