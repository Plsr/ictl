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

export function hasSaveQuery(params: SaveSearchParams): boolean {
  return Boolean(
    firstSearchParam(params.url)?.trim() ||
      firstSearchParam(params.title)?.trim() ||
      firstSearchParam(params.text)?.trim(),
  );
}
