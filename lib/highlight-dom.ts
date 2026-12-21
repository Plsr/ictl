import {
  resolveHighlightSpan,
  type AnchoredHighlight,
} from "./highlight-anchoring";

const TEXT_NODE = 3;
const ELEMENT_NODE = 1;

export type HighlightMark = AnchoredHighlight & {
  id: string;
};

/**
 * Replace the container contents with sanitized HTML, then wrap highlight
 * ranges. The container must be a DOM node React does not reconcile children
 * for. On failure the clean HTML is restored and no error is thrown.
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
  let text = "";
  const visit = (node: Node) => {
    if (node.nodeType === TEXT_NODE) {
      text += node.textContent ?? "";
      return;
    }
    for (const child of Array.from(node.childNodes)) {
      visit(child);
    }
  };
  visit(root);
  return text;
}

export function domPointToOffset(
  root: Node,
  container: Node,
  offset: number,
): number | null {
  if (!root.contains(container)) {
    return null;
  }

  if (container.nodeType === TEXT_NODE) {
    const text = container.textContent ?? "";
    let count = 0;
    let found = false;
    visitTextNodes(root, (node) => {
      if (found) {
        return;
      }
      if (node === container) {
        const clamped = clamp(offset, 0, text.length);
        count += clamped;
        found = true;
        return;
      }
      count += node.textContent?.length ?? 0;
    });
    return found ? count : null;
  }

  if (container.nodeType !== ELEMENT_NODE) {
    return null;
  }

  const children = container.childNodes;
  const index = clamp(offset, 0, children.length);
  const boundary = children[index] ?? null;

  if (!boundary) {
    let count = 0;
    let finished = false;
    const visit = (node: Node): boolean => {
      if (node === container) {
        count += plainText(container).length;
        finished = true;
        return true;
      }
      if (node.nodeType === TEXT_NODE) {
        count += node.textContent?.length ?? 0;
        return false;
      }
      for (const child of Array.from(node.childNodes)) {
        if (visit(child)) {
          return true;
        }
      }
      return false;
    };
    visit(root);
    return finished ? count : null;
  }

  let count = 0;
  let reached = false;
  const visitUntil = (node: Node): boolean => {
    if (node === boundary) {
      reached = true;
      return true;
    }
    if (node.nodeType === TEXT_NODE) {
      count += node.textContent?.length ?? 0;
      return false;
    }
    for (const child of Array.from(node.childNodes)) {
      if (visitUntil(child)) {
        return true;
      }
    }
    return false;
  };
  visitUntil(root);
  return reached ? count : null;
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
  let cursor = 0;

  visitTextNodes(root, (node) => {
    if (cursor >= end) {
      return;
    }
    const length = node.textContent?.length ?? 0;
    const nodeStart = cursor;
    const nodeEnd = cursor + length;
    const sliceStart = Math.max(start, nodeStart);
    const sliceEnd = Math.min(end, nodeEnd);
    if (sliceStart < sliceEnd) {
      slices.push({
        node,
        start: sliceStart - nodeStart,
        end: sliceEnd - nodeStart,
      });
    }
    cursor = nodeEnd;
  });

  return slices;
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

function visitTextNodes(root: Node, visit: (node: Text) => void): void {
  const walk = (node: Node) => {
    if (node.nodeType === TEXT_NODE) {
      visit(node as Text);
      return;
    }
    for (const child of Array.from(node.childNodes)) {
      walk(child);
    }
  };
  walk(root);
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}
