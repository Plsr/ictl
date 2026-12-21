import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHTML } from "linkedom";
import { plainTextFromHtml } from "./article-text";
import { sanitizeArticleHtml } from "./extract-article";
import {
  applyHighlights,
  domPointToOffset,
  plainText,
  renderArticleHtml,
} from "./highlight-dom";
import {
  contextAround,
  resolveHighlightSpan,
  type AnchoredHighlight,
} from "./highlight-anchoring";

const anchor = (
  quote: string,
  start: number,
  end: number,
  prefix: string | null = null,
  suffix: string | null = null,
): AnchoredHighlight => ({
  quote,
  start_offset: start,
  end_offset: end,
  prefix,
  suffix,
});

describe("sanitizeArticleHtml", () => {
  it("forces article links to open in a new tab without the opener", () => {
    const html = sanitizeArticleHtml(
      '<a href="https://example.com/story" target="evil" rel="opener">a link</a>',
    );
    assert.match(html, /href="https:\/\/example\.com\/story"/);
    assert.match(html, /rel="noreferrer noopener"/);
    assert.match(html, /target="_blank"/);
    assert.doesNotMatch(html, /evil/);
    const stripped = sanitizeArticleHtml('<a href="javascript:alert(1)">x</a>');
    assert.doesNotMatch(stripped, /javascript/i);
    assert.doesNotMatch(stripped, /href=/);
  });
});

describe("resolveHighlightSpan", () => {
  it("uses the stored offsets when the quote still matches", () => {
    const text = "alpha cat omega cat end";
    const span = resolveHighlightSpan(text, anchor("cat", 16, 19, "wrong", "context"));
    assert.deepEqual(span, [16, 19]);
  });

  it("recovers a shifted quote with prefix and suffix", () => {
    const text = "X say cat. say cat!";
    const span = resolveHighlightSpan(text, anchor("cat", 13, 16, "say ", "!"));
    assert.deepEqual(span, [15, 18]);
    assert.equal(text.slice(span?.[0], span?.[1]), "cat");
  });

  it("breaks context ties by proximity to the stored offset", () => {
    const text = "cat cat";
    assert.deepEqual(resolveHighlightSpan(text, anchor("cat", 4, 7)), [4, 7]);
    assert.deepEqual(resolveHighlightSpan(text, anchor("cat", 0, 3)), [0, 3]);
    assert.deepEqual(resolveHighlightSpan(text, anchor("cat", 3, 6)), [4, 7]);
  });

  it("returns null when the quote is missing and does not throw", () => {
    assert.equal(resolveHighlightSpan("abc", anchor("z", 0, 1)), null);
    assert.equal(resolveHighlightSpan("abc", anchor("", 0, 0)), null);
    assert.equal(
      resolveHighlightSpan("abc", {
        quote: "a",
        start_offset: Number.NaN,
        end_offset: Number.NaN,
        prefix: null,
        suffix: null,
      })?.[0],
      0,
    );
    assert.doesNotThrow(() => {
      resolveHighlightSpan("abc", anchor("a", -5, -1));
      resolveHighlightSpan("abc", anchor("nope", 100, 200));
    });
  });
});

describe("contextAround", () => {
  it("keeps about 32 characters on each side", () => {
    const text = `${"a".repeat(40)}QUOTE${"b".repeat(40)}`;
    const start = 40;
    const end = 45;
    const context = contextAround(text, start, end);
    assert.equal(context.prefix, "a".repeat(32));
    assert.equal(context.suffix, "b".repeat(32));
    assert.equal(contextAround("ab", 0, 2).prefix, "");
    assert.equal(contextAround("ab", 0, 2).suffix, "");
  });
});

describe("highlight dom", () => {
  it("reads offsets across inline elements", () => {
    const { root } = mount(`<p>Hello <em>kind</em> world</p>`);
    const em = root.querySelector("em");
    const emText = em?.firstChild;
    assert.ok(emText);
    assert.equal(plainText(root), "Hello kind world");
    assert.equal(domPointToOffset(root, emText, 0), 6);
    assert.equal(domPointToOffset(root, emText, 4), 10);
    const paragraph = root.querySelector("p");
    assert.ok(paragraph);
    assert.equal(domPointToOffset(root, paragraph, 0), 0);
    assert.equal(domPointToOffset(root, paragraph, paragraph.childNodes.length), plainText(root).length);
  });

  it("wraps a range that crosses em, strong, and a link", () => {
    const html = `<p>Hello <em>emphasized <strong>and bold</strong> words</em> here. See <a href="https://example.com">the source</a> today.</p>`;
    const { root } = mount(html);
    const text = plainText(root);
    const quote = "emphasized and bold";
    const start = text.indexOf(quote);
    renderArticleHtml(root, html, [
      {
        id: "h1",
        ...anchor(quote, start, start + quote.length),
      },
    ]);

    assert.equal(plainText(root), text);
    assert.equal(textInsideMark(root, "h1"), quote);
    assert.equal(root.querySelectorAll("a").length, 1);
    assert.equal(root.querySelector("a")?.getAttribute("href"), "https://example.com");
    assert.ok(root.querySelector("strong"));
    assert.ok(root.querySelector("em"));
  });

  it("keeps adjacent and overlapping highlights without dropping text", () => {
    const html = "<p>abcdefghijklmnopqrstuvwxyz</p>";
    const { root } = mount(html);
    renderArticleHtml(root, html, [
      { id: "early", ...anchor("abcdef", 0, 6) },
      { id: "next", ...anchor("ghij", 6, 10) },
      { id: "over", ...anchor("efghij", 4, 10) },
    ]);

    assert.equal(plainText(root), "abcdefghijklmnopqrstuvwxyz");
    assert.equal(textInsideMark(root, "early"), "abcdef");
    assert.equal(textInsideMark(root, "next"), "ghij");
    assert.equal(textInsideMark(root, "over"), "efghij");
  });

  it("skips a highlight that cannot be placed", () => {
    const html = "<p>Only this sentence.</p>";
    const { root } = mount(html);
    applyHighlights(root, [
      { id: "missing", ...anchor("not present", 0, 11) },
    ]);
    assert.equal(root.querySelectorAll("mark").length, 0);
    assert.equal(plainText(root), "Only this sentence.");
  });

  it("matches server plain text to the rendered text nodes", () => {
    const html = "<h2>Title</h2><p>Hello <em>world</em>.</p><pre><code>const n = 1;</code></pre>";
    const { root } = mount(html);
    assert.equal(plainTextFromHtml(html), plainText(root));
  });
});

function mount(html: string): { root: HTMLElement } {
  const { document } = parseHTML(`<div id="root"></div>`);
  const root = document.getElementById("root");
  assert.ok(root);
  root.innerHTML = html;
  return { root: root as HTMLElement };
}

function textInsideMark(root: Node, id: string): string {
  let text = "";
  const visit = (node: Node) => {
    if (node.nodeType === 3) {
      if (insideMark(node, id)) {
        text += node.textContent ?? "";
      }
      return;
    }
    for (const child of Array.from(node.childNodes)) {
      visit(child);
    }
  };
  visit(root);
  return text;
}

function insideMark(node: Node, id: string): boolean {
  let current = node.parentNode;
  while (current) {
    if (
      current.nodeType === 1 &&
      (current as Element).getAttribute("data-highlight-id") === id
    ) {
      return true;
    }
    current = current.parentNode;
  }
  return false;
}
