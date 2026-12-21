import {
  resolveHighlightSpan,
  type AnchoredHighlight,
} from "./highlight-anchoring";

const TEXT_NODE = 3;
const ELEMENT_NODE = 1;

const BLOCK_TAGS = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "CAPTION",
  "DD",
  "DIV",
  "DL",
  "DT",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HR",
  "LI",
  "MAIN",
  "NAV",
  "OL",
  "P",
  "PRE",
  "SECTION",
  "TABLE",
  "TBODY",
  "TD",
  "TFOOT",
  "TH",
  "THEAD",
  "TR",
  "UL",
]);

export type HighlightMark = AnchoredHighlight & {
  id: string;
};

type TextSpan = {
  node: Text;
  start: number;
  length: number;
};

type WalkState = {
  text: string;
  spans: TextSpan[];
  inPre: boolean;
  found: number | null;
};

/**
 * Replace the container contents with sanitized HTML, then wrap highlight
 * ranges. Callers must leave this container's children unowned by React so a
 * later render cannot wipe the marks. On failure the clean HTML is restored
 * and no error is thrown.
 */
export function renderArticleHtml(
  root: HTMLElement,
  html: string,
  highlights: readonly HighlightMark[],
): void {
  root.innerHTML = html;
  try {
    applyHighlights(root, highlights);
  } catch {
    root.innerHTML = html;
  }
}

export function plainText(root: Node): string {
  return walk(root, null).text;
}

export function domPointToOffset(
  root: Node,
  container: Node,
  offset: number,
): number | null {
  if (!root.contains(container)) {
    return null;
  }
  return walk(root, { container, offset }).found;
}

export function applyHighlights(
  root: HTMLElement,
  highlights: readonly HighlightMark[],
): void {
  const text = plainText(root);
  const spans: Array<{ id: string; start: number; end: number }> = [];

  for (const highlight of highlights) {
    const span = resolveHighlightSpan(text, highlight);
    if (!span) {
      continue;
    }
    const [start, end] = span;
    if (end <= start) {
      continue;
    }
    spans.push({ id: highlight.id, start, end });
  }

  spans.sort((left, right) => left.start - right.start || right.end - left.end);

  for (const span of spans) {
    wrapRange(root, span.start, span.end, span.id);
  }
}

function wrapRange(root: HTMLElement, start: number, end: number, id: string): void {
  const slices = collectSlices(root, start, end);
  for (let index = slices.length - 1; index >= 0; index -= 1) {
    const slice = slices[index];
    if (!slice) {
      continue;
    }
    wrapTextSlice(slice.node, slice.start, slice.end, id);
  }
}

function collectSlices(
  root: HTMLElement,
  start: number,
  end: number,
): Array<{ node: Text; start: number; end: number }> {
  const slices: Array<{ node: Text; start: number; end: number }> = [];
  for (const span of walk(root, null).spans) {
    const spanEnd = span.start + span.length;
    const sliceStart = Math.max(start, span.start);
    const sliceEnd = Math.min(end, spanEnd);
    if (sliceStart < sliceEnd) {
      slices.push({
        node: span.node,
        start: sliceStart - span.start,
        end: sliceEnd - span.start,
      });
    }
  }
  return slices;
}

function walk(
  root: Node,
  target: { container: Node; offset: number } | null,
): WalkState {
  const state: WalkState = { text: "", spans: [], inPre: false, found: null };
  traverse(root, state, target);
  return state;
}

function traverse(
  node: Node,
  state: WalkState,
  target: { container: Node; offset: number } | null,
): boolean {
  if (state.found !== null) {
    return true;
  }

  if (node.nodeType === TEXT_NODE) {
    const value = node.textContent ?? "";
    // Newlines between blocks are source formatting. The block boundary below
    // contributes the one separator, so the quote does not gain a blank line.
    const sourceBreak = isFormattingBreak(node as Text, value, state.inPre);
    if (sourceBreak) {
      if (target && node === target.container) {
        ensureNewline(state);
        state.found = state.text.length;
        return true;
      }
      return false;
    }
    if (target && node === target.container) {
      state.found = state.text.length + clamp(target.offset, 0, value.length);
      return true;
    }
    if (value.length > 0) {
      state.spans.push({
        node: node as Text,
        start: state.text.length,
        length: value.length,
      });
      state.text += value;
    }
    return false;
  }

  if (node.nodeType !== ELEMENT_NODE) {
    return false;
  }

  const element = node as Element;
  if (element.tagName === "BR") {
    if (target && node === target.container) {
      state.found = state.text.length + (target.offset > 0 ? 1 : 0);
      return true;
    }
    state.text += "\n";
    return false;
  }

  const wasPre = state.inPre;
  const block = !state.inPre && BLOCK_TAGS.has(element.tagName);
  if (block) {
    ensureNewline(state);
  }
  if (element.tagName === "PRE") {
    state.inPre = true;
  }

  if (target && node === target.container) {
    const children = Array.from(element.childNodes);
    const index = clamp(target.offset, 0, children.length);
    for (let childIndex = 0; childIndex < index; childIndex += 1) {
      const child = children[childIndex];
      if (child && traverse(child, state, target)) {
        state.inPre = wasPre;
        return true;
      }
    }
    const next = children[index];
    if (next?.nodeType === ELEMENT_NODE) {
      const nextElement = next as Element;
      if (
        nextElement.tagName !== "BR" &&
        !state.inPre &&
        BLOCK_TAGS.has(nextElement.tagName)
      ) {
        ensureNewline(state);
      }
    }
    state.found = state.text.length;
    state.inPre = wasPre;
    return true;
  }

  for (const child of Array.from(element.childNodes)) {
    if (traverse(child, state, target)) {
      state.inPre = wasPre;
      return true;
    }
  }

  state.inPre = wasPre;
  return false;
}

const COMMENT_NODE = 8;

function isFormattingBreak(node: Text, value: string, inPre: boolean): boolean {
  if (inPre || !value.includes("\n") || !/^\s+$/.test(value)) {
    return false;
  }
  const previous = meaningfulSibling(node, "previousSibling");
  const next = meaningfulSibling(node, "nextSibling");
  if (!previous || !next) {
    return true;
  }
  return isBlockNode(previous) || isBlockNode(next);
}

function meaningfulSibling(
  node: Node,
  direction: "previousSibling" | "nextSibling",
): Node | null {
  let sibling = node[direction];
  while (sibling) {
    if (sibling.nodeType === COMMENT_NODE) {
      sibling = sibling[direction];
      continue;
    }
    if (sibling.nodeType === TEXT_NODE) {
      const text = sibling.textContent ?? "";
      if (text.length === 0 || /^\s+$/.test(text)) {
        sibling = sibling[direction];
        continue;
      }
    }
    return sibling;
  }
  return null;
}

function isBlockNode(node: Node): boolean {
  return node.nodeType === ELEMENT_NODE && BLOCK_TAGS.has((node as Element).tagName);
}

function ensureNewline(state: WalkState) {
  if (state.text.length === 0 || /[^\S\n]*\n[^\S\n]*$/.test(state.text)) {
    return;
  }
  state.text += "\n";
}

function wrapTextSlice(node: Text, start: number, end: number, highlightId: string): void {
  const length = node.textContent?.length ?? 0;
  if (start < 0 || end > length || start >= end) {
    return;
  }

  let target = node;
  if (end < length) {
    splitTextNode(target, end);
  }
  if (start > 0) {
    const next = splitTextNode(target, start);
    if (!next) {
      return;
    }
    target = next;
  }

  const parent = target.parentNode;
  if (!parent || parent.nodeType !== ELEMENT_NODE) {
    return;
  }

  const parentElement = parent as Element;
  if (
    parentElement.tagName === "MARK" &&
    parentElement.getAttribute("data-highlight-id") === highlightId
  ) {
    return;
  }

  const documentRef = target.ownerDocument;
  if (!documentRef) {
    return;
  }

  const mark = documentRef.createElement("mark");
  mark.setAttribute("data-highlight-id", highlightId);
  parent.insertBefore(mark, target);
  mark.appendChild(target);
}

function splitTextNode(node: Text, offset: number): Text | null {
  const value = node.textContent ?? "";
  if (offset <= 0 || offset >= value.length) {
    return offset <= 0 ? node : null;
  }

  const parent = node.parentNode;
  const documentRef = node.ownerDocument;
  if (!parent || !documentRef) {
    return null;
  }

  node.textContent = value.slice(0, offset);
  const after = documentRef.createTextNode(value.slice(offset));
  parent.insertBefore(after, node.nextSibling);
  return after;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}
