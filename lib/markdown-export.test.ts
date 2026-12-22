import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FILENAME_SLUG_MAX,
  formatArchiveMarkdown,
  formatArticleMarkdown,
  markdownAttachmentHeaders,
  slugifyFilename,
  type MarkdownExportArticle,
} from "./markdown-export";

const article = (
  overrides: Partial<MarkdownExportArticle> = {},
): MarkdownExportArticle => ({
  title: "Calm reading notes",
  url: "https://example.com/calm",
  author: "Ada Lovelace",
  site_name: "Example Journal",
  notes: "Remember the spacing advice",
  tags: ["design", "reading"],
  created_at: "2026-12-01T10:00:00.000Z",
  read_at: "2026-12-02T12:00:00.000Z",
  ...overrides,
});

describe("slugifyFilename", () => {
  it("builds a lowercase ASCII slug from the title", () => {
    assert.equal(slugifyFilename("Calm Reading Notes"), "calm-reading-notes");
  });

  it("strips punctuation and collapses separators", () => {
    assert.equal(slugifyFilename("Hello, world! (v2)"), "hello-world-v2");
  });

  it("folds accents and drops remaining non-ASCII", () => {
    assert.equal(slugifyFilename("Café Über 東京"), "cafe-uber");
  });

  it("bounds the slug length and trims a trailing hyphen", () => {
    const slug = slugifyFilename(`${"a".repeat(60)} extra words here`);
    assert.ok(slug.length <= FILENAME_SLUG_MAX);
    assert.equal(slug.endsWith("-"), false);
  });

  it("falls back to article when nothing usable remains", () => {
    assert.equal(slugifyFilename(""), "article");
    assert.equal(slugifyFilename("!!!"), "article");
    assert.equal(slugifyFilename("東京"), "article");
  });
});

describe("formatArticleMarkdown", () => {
  it("includes title, metadata, notes, tags, and highlights", () => {
    const markdown = formatArticleMarkdown(article(), [
      { quote: "Leave enough margin for the eye", note: "Useful later" },
    ]);

    assert.equal(
      markdown,
      [
        "# Calm reading notes",
        "",
        "Source: https://example.com/calm",
        "Author: Ada Lovelace",
        "Site: Example Journal",
        "Saved: 2026-12-01",
        "Read: 2026-12-02",
        "Tags: #design #reading",
        "",
        "## Notes",
        "",
        "Remember the spacing advice",
        "",
        "## Highlights",
        "",
        "> Leave enough margin for the eye",
        "",
        "Useful later",
        "",
      ].join("\n"),
    );
  });

  it("omits missing optional fields, empty notes, and empty highlights", () => {
    const markdown = formatArticleMarkdown(
      article({
        author: null,
        site_name: "  ",
        notes: "   ",
        tags: [],
        read_at: null,
      }),
      [],
    );

    assert.equal(
      markdown,
      [
        "# Calm reading notes",
        "",
        "Source: https://example.com/calm",
        "Saved: 2026-12-01",
        "",
      ].join("\n"),
    );
    assert.equal(markdown.includes("## Notes"), false);
    assert.equal(markdown.includes("## Highlights"), false);
    assert.equal(markdown.includes("Author:"), false);
    assert.equal(markdown.includes("Tags:"), false);
  });

  it("prefixes every line of a multi-line quote", () => {
    const markdown = formatArticleMarkdown(article({ notes: null, tags: [] }), [
      {
        quote: "First line\n\nThird line",
        note: null,
      },
    ]);

    assert.match(markdown, /> First line\n> \n> Third line/);
  });

  it("keeps a highlight note under its quote", () => {
    const markdown = formatArticleMarkdown(article({ notes: null }), [
      { quote: "A short quote", note: "My remark" },
    ]);

    assert.match(markdown, /> A short quote\n\nMy remark/);
  });

  it("collapses multiline titles onto one heading", () => {
    const markdown = formatArticleMarkdown(
      article({ title: "Calm\nreading notes", notes: null, tags: [] }),
      [],
    );

    assert.equal(markdown.startsWith("# Calm reading notes\n"), true);
    assert.equal(markdown.includes("\nreading notes"), false);
  });

  it("escapes Markdown and HTML in titles, notes, and quotes", () => {
    const markdown = formatArticleMarkdown(
      article({
        title: "Understanding <T>",
        notes: "Keep *this* literal",
        tags: [],
      }),
      [{ quote: "A *important* line", note: "See [1]" }],
    );

    assert.match(markdown, /^# Understanding \\<T\\>/m);
    assert.match(markdown, /Keep \\\*this\\\* literal/);
    assert.match(markdown, /> A \\\*important\\\* line/);
    assert.match(markdown, /See \\\[1\\\]/);
  });
});

describe("formatArchiveMarkdown", () => {
  it("adds a top heading and separates articles with a rule", () => {
    const markdown = formatArchiveMarkdown([
      {
        article: article({ title: "First" }),
        highlights: [],
      },
      {
        article: article({ title: "Second", notes: null, tags: [] }),
        highlights: [{ quote: "Quoted", note: null }],
      },
    ]);

    assert.equal(markdown.startsWith("# ictl Archive\n\n# First\n"), true);
    assert.match(markdown, /\n\n---\n\n# Second\n/);
    assert.match(markdown, /> Quoted/);
  });

  it("returns only the archive heading when there are no entries", () => {
    assert.equal(formatArchiveMarkdown([]), "# ictl Archive\n");
  });
});

describe("markdownAttachmentHeaders", () => {
  it("sets markdown download headers", () => {
    assert.deepEqual(markdownAttachmentHeaders("calm-reading-notes.md"), {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'attachment; filename="calm-reading-notes.md"',
      "Cache-Control": "private, no-store",
    });
  });
});
