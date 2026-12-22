export const ARCHIVE_QUERY_MAX = 200;

export type ArchiveSearchHighlight = {
  quote: string;
  note: string | null;
};

export type ArchiveSearchEntry = {
  title: string;
  notes: string | null;
  site_name: string | null;
  url: string;
  highlights: ArchiveSearchHighlight[];
};

/** Trim and cap a raw `?q=` value. Empty or whitespace-only queries become "". */
export function normalizeArchiveQuery(
  value: string | string[] | null | undefined,
): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") {
    return "";
  }
  return raw.trim().slice(0, ARCHIVE_QUERY_MAX);
}

export function archivePathWithQuery(query: string): string {
  return archivePathWithFilters(query);
}

export function archivePathWithFilters(
  query: string | string[] | null | undefined,
  tag?: string | null,
): string {
  const params = new URLSearchParams();
  const normalized = normalizeArchiveQuery(query);
  if (normalized) {
    params.set("q", normalized);
  }
  if (tag) {
    params.set("tag", tag);
  }
  const search = params.toString();
  return search ? `/archive?${search}` : "/archive";
}

export function markdownExportPath(
  query: string | string[] | null | undefined,
  tag?: string | null,
): string {
  const archivePath = archivePathWithFilters(query, tag);
  const search = archivePath.includes("?")
    ? archivePath.slice(archivePath.indexOf("?"))
    : "";
  return `/api/export/markdown${search}`;
}

export function filterArchiveEntries<T extends ArchiveSearchEntry>(
  entries: T[],
  query: string | string[] | null | undefined,
): T[] {
  const normalized = normalizeArchiveQuery(query);
  if (!normalized) {
    return entries;
  }

  const terms = normalized.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) {
    return entries;
  }

  return entries.filter((entry) => entryMatchesTerms(entry, terms));
}

function entryMatchesTerms(entry: ArchiveSearchEntry, terms: string[]): boolean {
  const haystack = archiveHaystack(entry);
  return terms.every((term) => haystack.includes(term));
}

function archiveHaystack(entry: ArchiveSearchEntry): string {
  const parts = [
    entry.title,
    entry.notes ?? "",
    entry.site_name ?? "",
    entry.url,
    hostnameFromUrl(entry.url),
  ];

  for (const highlight of entry.highlights) {
    parts.push(highlight.quote, highlight.note ?? "");
  }

  return parts.join("\n").toLowerCase();
}

function hostnameFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
