export const TAG_MAX_LENGTH = 32;
export const TAGS_MAX_COUNT = 20;

const TAG_ALLOWED = /[^a-z0-9-_]/g;

/** Normalize a single raw tag. Returns null when nothing usable remains. */
export function normalizeTag(raw: string): string | null {
  if (typeof raw !== "string") {
    return null;
  }

  let value = raw.trim();
  if (value.startsWith("#")) {
    value = value.slice(1).trim();
  }

  value = value.toLowerCase().replace(/\s+/g, "-");
  value = value.replace(TAG_ALLOWED, "");
  value = value.replace(/-+/g, "-");
  value = value.replace(/^-+|-+$/g, "");

  if (value.length > TAG_MAX_LENGTH) {
    value = value.slice(0, TAG_MAX_LENGTH).replace(/-+$/g, "");
  }

  return value.length > 0 ? value : null;
}

/**
 * Normalize tags from a comma/whitespace-separated string or a list.
 * Deduplicates while preserving first-seen order and caps at 20 tags.
 */
export function normalizeTags(input: string | string[]): string[] {
  return collectNormalizedTags(splitTagInput(input)).slice(0, TAGS_MAX_COUNT);
}

/** Normalize without applying the 20-tag cap, so callers can reject overflow. */
export function normalizeTagsUncapped(input: string | string[]): string[] {
  return collectNormalizedTags(splitTagInput(input));
}

/**
 * Parse a tag-editor draft. Commas separate tags; spaces stay inside a tag
 * so `long read` becomes `long-read`.
 */
export function parseTagDraft(raw: string): string[] {
  return collectNormalizedTags(raw.split(","));
}

function splitTagInput(input: string | string[]): string[] {
  if (Array.isArray(input)) {
    return input;
  }
  if (typeof input !== "string") {
    return [];
  }
  return input.split(/[,\s]+/);
}

function collectNormalizedTags(parts: string[]): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const part of parts) {
    const tag = normalizeTag(part);
    if (!tag || seen.has(tag)) {
      continue;
    }
    seen.add(tag);
    tags.push(tag);
  }

  return tags;
}

export function formatTagsForInput(tags: string[]): string {
  return tags.join(", ");
}

/** Normalize a `?tag=` query value. Invalid or empty values become null. */
export function normalizeTagParam(
  value: string | string[] | null | undefined,
): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") {
    return null;
  }
  return normalizeTag(raw);
}

export function uniqueSortedTags(tagLists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>();
  for (const list of tagLists) {
    for (const tag of list) {
      const normalized = normalizeTag(tag);
      if (normalized) {
        seen.add(normalized);
      }
    }
  }
  return [...seen].sort((a, b) => a.localeCompare(b));
}

export function queuePathWithTag(tag?: string | null): string {
  if (!tag) {
    return "/";
  }
  const params = new URLSearchParams();
  params.set("tag", tag);
  return `/?${params.toString()}`;
}

export function articleTags(tags: string[] | null | undefined): string[] {
  return Array.isArray(tags) ? tags : [];
}
