/** Characters of surrounding text stored with a highlight for offset recovery. */
export const HIGHLIGHT_CONTEXT_RADIUS = 32;

export type AnchoredHighlight = {
  start_offset: number;
  end_offset: number;
  quote: string;
  prefix: string | null;
  suffix: string | null;
};

/**
 * Resolve a highlight to a half-open [start, end) span inside `plainText`.
 * Returns null when the quote cannot be placed. Never throws.
 */
export function resolveHighlightSpan(
  plainText: string,
  highlight: AnchoredHighlight,
): readonly [number, number] | null {
  const quote = highlight.quote;
  if (typeof quote !== "string" || quote.length === 0) {
    return null;
  }

  const start = highlight.start_offset;
  const end = highlight.end_offset;
  if (
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    end <= plainText.length &&
    end > start &&
    plainText.slice(start, end) === quote
  ) {
    return [start, end];
  }

  const matches = findOccurrences(plainText, quote);
  if (matches.length === 0) {
    return null;
  }

  const preferred = Number.isInteger(start) ? start : 0;
  let bestIndex = matches[0] ?? 0;
  let bestScore = contextScore(plainText, bestIndex, quote, highlight);
  let bestDistance = Math.abs(bestIndex - preferred);

  for (let index = 1; index < matches.length; index += 1) {
    const candidate = matches[index] ?? 0;
    const score = contextScore(plainText, candidate, quote, highlight);
    const distance = Math.abs(candidate - preferred);
    if (score > bestScore || (score === bestScore && distance < bestDistance)) {
      bestIndex = candidate;
      bestScore = score;
      bestDistance = distance;
    }
  }

  return [bestIndex, bestIndex + quote.length];
}

export function contextAround(
  plainText: string,
  start: number,
  end: number,
  radius = HIGHLIGHT_CONTEXT_RADIUS,
): { prefix: string; suffix: string } {
  const safeStart = clamp(start, 0, plainText.length);
  const safeEnd = clamp(end, safeStart, plainText.length);
  return {
    prefix: plainText.slice(Math.max(0, safeStart - radius), safeStart),
    suffix: plainText.slice(safeEnd, safeEnd + radius),
  };
}

function findOccurrences(haystack: string, needle: string): number[] {
  const indices: number[] = [];
  if (needle.length === 0 || needle.length > haystack.length) {
    return indices;
  }

  let from = 0;
  while (from <= haystack.length - needle.length) {
    const found = haystack.indexOf(needle, from);
    if (found === -1) {
      break;
    }
    indices.push(found);
    from = found + 1;
  }

  return indices;
}

function contextScore(
  plainText: string,
  index: number,
  quote: string,
  highlight: AnchoredHighlight,
): number {
  const prefix = highlight.prefix ?? "";
  const suffix = highlight.suffix ?? "";
  let score = 0;

  if (prefix.length > 0) {
    const before = plainText.slice(Math.max(0, index - prefix.length), index);
    score += sharedEdgeLength(before, prefix, "suffix");
  }

  if (suffix.length > 0) {
    const after = plainText.slice(index + quote.length, index + quote.length + suffix.length);
    score += sharedEdgeLength(after, suffix, "prefix");
  }

  return score;
}

function sharedEdgeLength(
  actual: string,
  expected: string,
  edge: "prefix" | "suffix",
): number {
  const max = Math.min(actual.length, expected.length);
  let count = 0;

  for (let offset = 0; offset < max; offset += 1) {
    const actualIndex = edge === "prefix" ? offset : actual.length - 1 - offset;
    const expectedIndex = edge === "prefix" ? offset : expected.length - 1 - offset;
    if (actual.charCodeAt(actualIndex) !== expected.charCodeAt(expectedIndex)) {
      break;
    }
    count += 1;
  }

  return count;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}
