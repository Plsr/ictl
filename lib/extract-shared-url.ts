const HTTP_URL_PATTERN = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;

/**
 * First valid http(s) URL from a Web Share Target or bookmarklet payload.
 * Prefers `url`, then scans `text` because many Android apps put the link there.
 */
export function extractSharedUrl({
  url,
  text,
}: {
  url?: string | null;
  text?: string | null;
}): string | null {
  return (
    completeHttpUrl(url) ??
    completeHttpUrl(text) ??
    scannedHttpUrl(url) ??
    scannedHttpUrl(text)
  );
}

/** A complete `url` value is kept as-is, including trailing punctuation. */
function completeHttpUrl(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }

  return normalizeHttpUrl(trimmed);
}

function scannedHttpUrl(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const matches = trimmed.match(HTTP_URL_PATTERN) ?? [];
  for (const match of matches) {
    const normalized = normalizeHttpUrl(stripTrailingPunctuation(match));
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

function stripTrailingPunctuation(value: string): string {
  let result = value.replace(TRAILING_PUNCTUATION, "");

  while (result.endsWith(")") && countChar(result, ")") > countChar(result, "(")) {
    result = result.slice(0, -1).replace(TRAILING_PUNCTUATION, "");
  }

  while (result.endsWith("]") && countChar(result, "]") > countChar(result, "[")) {
    result = result.slice(0, -1).replace(TRAILING_PUNCTUATION, "");
  }

  return result;
}

function countChar(value: string, char: string): number {
  let count = 0;
  for (const current of value) {
    if (current === char) {
      count += 1;
    }
  }
  return count;
}

function normalizeHttpUrl(value: string): string | null {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
