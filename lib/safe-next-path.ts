const BASE = "https://ictl.invalid";

/**
 * A same-origin path safe to use after sign-in.
 * Rejects absolute URLs, protocol-relative paths, and backslash tricks.
 * Query strings may contain `://` (for example `/archive?q=https://example.com`).
 */
export function sanitizeNextPath(
  value: string | null | undefined,
): string | null {
  return safeNextPath(value);
}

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

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE || url.username || url.password) {
    return null;
  }

  let decodedPath = url.pathname;
  try {
    decodedPath = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (
    !decodedPath.startsWith("/") ||
    decodedPath.startsWith("//") ||
    decodedPath.includes("\\") ||
    decodedPath.includes("://") ||
    hasControlChar(decodedPath)
  ) {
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
