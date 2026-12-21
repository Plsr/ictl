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
    assert.equal(plainText(root), "Title\nHello world.\nconst n = 1;");
  });

  it("keeps separators across paragraphs, breaks, lists, and table cells", () => {
    assert.equal(plainText(mount("<p>Hello</p><p>World</p>").root), "Hello\nWorld");
    assert.equal(plainText(mount("<p>Hello</p>\n  <p>World</p>").root), "Hello\n  \nWorld");
    assert.equal(
      plainText(mount("<p>Line before<br>line after</p>").root),
      "Line before\nline after",
    );
    assert.equal(plainText(mount("<ul><li>One</li><li>Two</li></ul>").root), "One\nTwo");
    assert.equal(
      plainText(mount("<table><tr><td>A</td><td>B</td></tr></table>").root),
      "A\nB",
    );
    assert.equal(
      plainText(mount("<p>Before</p><pre><code>a\nb</code></pre>").root),
      "Before\na\nb",
    );
  });

  it("anchors a selection that crosses a paragraph boundary", () => {
    const html = "<p>Hello</p><p>World</p>";
    const { root } = mount(html);
    const text = plainText(root);
    const first = root.querySelectorAll("p")[0]?.firstChild;
    const second = root.querySelectorAll("p")[1]?.firstChild;
    assert.ok(first);
    assert.ok(second);
    assert.equal(domPointToOffset(root, first, 0), 0);
    assert.equal(domPointToOffset(root, first, 5), 5);
    assert.equal(domPointToOffset(root, second, 0), 6);
    assert.equal(domPointToOffset(root, second, 5), 11);
    assert.equal(text.slice(0, 11), "Hello\nWorld");

    const br = mount("<p>Line before<br>line after</p>");
    const brText = plainText(br.root);
    const before = br.root.querySelector("p")?.firstChild;
    const after = br.root.querySelector("br")?.nextSibling;
    assert.ok(before);
    assert.ok(after);
    const brStart = domPointToOffset(br.root, before, 0);
    const brEnd = domPointToOffset(br.root, after, after.textContent?.length ?? 0);
    assert.equal(brText.slice(brStart ?? 0, brEnd ?? 0), "Line before\nline after");

    renderArticleHtml(root, html, [
      {
        id: "both",
        ...anchor("Hello\nWorld", 0, 11),
      },
    ]);
    assert.equal(plainText(root), "Hello\nWorld");
    assert.equal(textInsideMark(root, "both"), "HelloWorld");
    assert.ok(root.querySelectorAll("mark[data-highlight-id='both']").length >= 2);
  });

  it("keeps a newline that wrapping splits into its own text node", () => {
    const html = "<p>Hello\nworld again</p>";
    const { root } = mount(html);
    const text = plainText(root);
    assert.equal(text, "Hello\nworld again");
    const hello = text.indexOf("Hello");
    const world = text.indexOf("world");
    renderArticleHtml(root, html, [
      { id: "hello", ...anchor("Hello", hello, hello + "Hello".length) },
      { id: "world", ...anchor("world", world, world + "world".length) },
    ]);
    const after = plainText(root);
    assert.equal(after, "Hello\nworld again");
    assert.equal(textInsideMark(root, "hello"), "Hello");
    assert.equal(textInsideMark(root, "world"), "world");
    assert.equal(after.indexOf("again"), "Hello\nworld ".length);
  });

  it("keeps offsets when wrapping splits a leading indented newline", () => {
    const html = "<p>\n  Hello world</p>";
    const { root } = mount(html);
    const before = plainText(root);
    const hello = before.indexOf("Hello");
    const world = before.indexOf("world");
    assert.ok(hello >= 0 && world > hello);
    renderArticleHtml(root, html, [
      { id: "hello", ...anchor("Hello", hello, hello + "Hello".length) },
      { id: "world", ...anchor("world", world, world + "world".length) },
    ]);
    const after = plainText(root);
    assert.equal(after, before);
    assert.equal(after.indexOf("Hello"), hello);
    assert.equal(after.indexOf("world"), world);
    assert.equal(textInsideMark(root, "hello"), "Hello");
    assert.equal(textInsideMark(root, "world"), "world");
  });

  it("keeps a newline between a block and the following inline text", () => {
    assert.equal(plainText(mount("<p>One</p>\nInline text").root), "One\nInline text");
    assert.equal(plainText(mount("<p>One</p>Inline text").root), "One\nInline text");
  });

  it("keeps the block separator when a highlight splits leading spaces", () => {
    const html = "<p>One</p><p>  Two</p>";
    const { root } = mount(html);
    const before = plainText(root);
    assert.equal(before, "One\n  Two");
    const two = before.indexOf("Two");
    renderArticleHtml(root, html, [
      { id: "two", ...anchor("Two", two, two + "Two".length) },
    ]);
    assert.equal(plainText(root), before);
    assert.equal(textInsideMark(root, "two"), "Two");
  });

  it("counts block separators at element boundaries", () => {
    const html = "<p>One</p><p>Two</p>";
    const { root } = mount(html);
    const text = plainText(root);
    assert.equal(text, "One\nTwo");
    const paragraphs = root.querySelectorAll("p");
    const first = paragraphs[0];
    const second = paragraphs[1];
    const firstText = first?.firstChild;
    const secondText = second?.firstChild;
    assert.ok(first);
    assert.ok(second);
    assert.ok(firstText);
    assert.ok(secondText);
    assert.equal(domPointToOffset(root, second, 0, "start"), 4);
    assert.equal(domPointToOffset(root, secondText, 0), 4);
    assert.equal(domPointToOffset(root, first, 1, "end"), 3);
    assert.equal(domPointToOffset(root, firstText, 3), 3);
    assert.equal(domPointToOffset(root, root, 1, "start"), 4);
    assert.equal(domPointToOffset(root, root, 1, "end"), 3);
    const start = domPointToOffset(root, second, 0, "start") ?? 0;
    const end = domPointToOffset(root, second, 1, "end") ?? 0;
    assert.equal(text.slice(start, end), "Two");
    assert.equal(text.slice(0, domPointToOffset(root, root, 1, "end") ?? 0), "One");
    assert.equal(text.slice(domPointToOffset(root, root, 1, "start") ?? 0), "Two");
  });

  it("starts a parent boundary on the following block text", () => {
    const { root } = mount("Inline<p>Two</p>");
    const paragraph = root.querySelector("p");
    assert.ok(paragraph);
    const text = plainText(root);
    assert.equal(text, "Inline\nTwo");
    const range = new DomPointRange();
    range.setStart(root, 1);
    range.setEnd(paragraph, 1);
    assert.ok(range.startContainer);
    assert.ok(range.endContainer);
    const start = domPointToOffset(root, range.startContainer, range.startOffset, "start");
    const end = domPointToOffset(root, range.endContainer, range.endOffset, "end");
    assert.equal(text.slice(start ?? 0, end ?? 0), "Two");
  });

  it("separates blocks with a single newline when the container also has a link", () => {
    const html = '<div><a href="#">top</a>\n<p>One</p>\n<p>Two</p></div>';
    const { root } = mount(html);
    const text = plainText(root);
    assert.equal(text, "top\nOne\nTwo");
    assert.equal(text.slice(text.indexOf("One"), text.indexOf("Two") + 3), "One\nTwo");
  });
});

class DomPointRange {
  startContainer: Node | null = null;
  startOffset = 0;
  endContainer: Node | null = null;
  endOffset = 0;

  setStart(container: Node, offset: number) {
    this.startContainer = container;
    this.startOffset = offset;
  }

  setEnd(container: Node, offset: number) {
    this.endContainer = container;
    this.endOffset = offset;
  }
}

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
