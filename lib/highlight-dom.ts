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
  pendingBlockBreak: boolean;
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
  bias: "start" | "end" = "end",
): number | null {
  if (!root.contains(container)) {
    return null;
  }
  return walk(root, { container, offset, bias }).found;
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
  target: { container: Node; offset: number; bias: "start" | "end" } | null,
): WalkState {
  const state: WalkState = {
    text: "",
    spans: [],
    pendingBlockBreak: false,
    found: null,
  };
  traverse(root, state, target);
  return state;
}

function traverse(
  node: Node,
  state: WalkState,
  target: { container: Node; offset: number; bias: "start" | "end" } | null,
): boolean {
  if (state.found !== null) {
    return true;
  }

  if (node.nodeType === TEXT_NODE) {
    const value = textData(node as Text);
    if (target && node === target.container) {
      separateFromPreviousBlock(state, value);
      state.found = state.text.length + clamp(target.offset, 0, value.length);
      return true;
    }
    emitText(state, node as Text, value);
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
    state.pendingBlockBreak = false;
    return false;
  }

  const block = BLOCK_TAGS.has(element.tagName);
  if (block) {
    noteBlockBoundary(state);
  }

  if (target && node === target.container) {
    const children = Array.from(element.childNodes);
    const index = clamp(target.offset, 0, children.length);
    for (let childIndex = 0; childIndex < index; childIndex += 1) {
      const child = children[childIndex];
      if (child && traverse(child, state, target)) {
        return true;
      }
    }
    if (target.bias === "start") {
      const nextText = firstNonEmptyTextFrom(element, index);
      separateFromPreviousBlock(state, nextText ?? "");
    }
    state.found = state.text.length;
    return true;
  }

  for (const child of Array.from(element.childNodes)) {
    if (traverse(child, state, target)) {
      return true;
    }
  }

  if (block) {
    noteBlockBoundary(state);
  }
  return false;
}

function textData(node: Text): string {
  return node.data;
}

function noteBlockBoundary(state: WalkState) {
  if (state.text.length > 0) {
    state.pendingBlockBreak = true;
  }
}

function separateFromPreviousBlock(state: WalkState, value: string) {
  if (!state.pendingBlockBreak || value.length === 0) {
    return;
  }
  if (!state.text.endsWith("\n") && !value.startsWith("\n")) {
    state.text += "\n";
  }
  state.pendingBlockBreak = false;
}

function firstNonEmptyTextFrom(element: Element, childIndex: number): string | null {
  const children = element.childNodes;
  for (let index = childIndex; index < children.length; index += 1) {
    const child = children[index];
    if (!child) {
      continue;
    }
    const value = firstNonEmptyTextIn(child);
    if (value !== null) {
      return value;
    }
  }
  return null;
}

function firstNonEmptyTextIn(node: Node): string | null {
  if (node.nodeType === TEXT_NODE) {
    const value = textData(node as Text);
    return value.length > 0 ? value : null;
  }
  if (node.nodeType !== ELEMENT_NODE || (node as Element).tagName === "BR") {
    return null;
  }
  for (const child of Array.from(node.childNodes)) {
    const value = firstNonEmptyTextIn(child);
    if (value !== null) {
      return value;
    }
  }
  return null;
}

function emitText(state: WalkState, node: Text, value: string) {
  separateFromPreviousBlock(state, value);
  if (value.length === 0) {
    return;
  }
  state.spans.push({
    node,
    start: state.text.length,
    length: value.length,
  });
  state.text += value;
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
