import { extractSharedUrl } from "@/lib/extract-shared-url";
import { sanitizeNextPath } from "@/lib/safe-next-path";

const NEXT_PATH_LIMIT = 2048;
const TITLE_LIMIT = 120;

export type SaveSearchParams = {
  url?: string | string[] | undefined;
  title?: string | string[] | undefined;
  text?: string | string[] | undefined;
};

export function firstSearchParam(
  value: string | string[] | undefined,
): string | null {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }
  return null;
}

/** Reconstruct `/save` plus the share query so login can return here. */
export function savePathFromParams(params: SaveSearchParams): string {
  const search = new URLSearchParams();
  const url = firstSearchParam(params.url);
  const title = firstSearchParam(params.title);
  const text = firstSearchParam(params.text);

  if (url) {
    search.set("url", url);
  }
  if (title) {
    search.set("title", title);
  }
  if (text) {
    search.set("text", text);
  }

  const query = search.toString();
  return query ? `/save?${query}` : "/save";
}

/**
 * Compact login return path for a share. Keeps the extracted URL and, when it
 * still fits, a short title. Raw share text is omitted once a URL is known.
 */
export function saveLoginNextPath(params: SaveSearchParams): string {
  const extractedUrl = extractSharedUrl({
    url: firstSearchParam(params.url),
    text: firstSearchParam(params.text),
  });

  if (!extractedUrl) {
    return "/save";
  }

  const urlOnly = pathWithQuery({ url: extractedUrl });
  const title = firstSearchParam(params.title)?.trim() ?? "";
  if (title) {
    const withTitle = pathWithQuery({
      url: extractedUrl,
      title: title.slice(0, TITLE_LIMIT),
    });
    if (withTitle.length < NEXT_PATH_LIMIT && sanitizeNextPath(withTitle)) {
      return withTitle;
    }
  }

  if (urlOnly.length <= NEXT_PATH_LIMIT && sanitizeNextPath(urlOnly)) {
    return urlOnly;
  }

  return "/save";
}

export function hasSaveQuery(params: SaveSearchParams): boolean {
  return Boolean(
    firstSearchParam(params.url)?.trim() ||
      firstSearchParam(params.title)?.trim() ||
      firstSearchParam(params.text)?.trim(),
  );
}

function pathWithQuery(fields: { url: string; title?: string }): string {
  const search = new URLSearchParams();
  search.set("url", fields.url);
  if (fields.title) {
    search.set("title", fields.title);
  }
  return `/save?${search.toString()}`;
}
