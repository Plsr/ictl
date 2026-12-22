import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  archivePathWithFilters,
  archivePathWithQuery,
  filterArchiveEntries,
  markdownExportPath,
  normalizeArchiveQuery,
  type ArchiveSearchEntry,
} from "./archive-search";

const entry = (
  overrides: Partial<ArchiveSearchEntry> = {},
): ArchiveSearchEntry => ({
  title: "Calm reading notes",
  notes: "Remember the spacing advice",
  site_name: "Example Journal",
  url: "https://www.example.com/posts/calm-reading",
  highlights: [
    {
      quote: "Leave enough margin for the eye",
      note: "Useful for the reader layout",
    },
  ],
  ...overrides,
});

describe("normalizeArchiveQuery", () => {
  it("treats empty and whitespace queries as empty", () => {
    assert.equal(normalizeArchiveQuery(""), "");
    assert.equal(normalizeArchiveQuery("   "), "");
    assert.equal(normalizeArchiveQuery("\n\t"), "");
    assert.equal(normalizeArchiveQuery(null), "");
    assert.equal(normalizeArchiveQuery(undefined), "");
  });

  it("trims and keeps the first value when q is repeated", () => {
    assert.equal(normalizeArchiveQuery("  margin  "), "margin");
    assert.equal(normalizeArchiveQuery(["  notes ", "ignored"]), "notes");
  });
});

describe("archivePathWithQuery", () => {
  it("omits q when the query is empty and encodes a real query", () => {
    assert.equal(archivePathWithQuery("  "), "/archive");
    assert.equal(archivePathWithQuery("calm reading"), "/archive?q=calm+reading");
  });
});

describe("archivePathWithFilters", () => {
  it("preserves search when combining q and tag", () => {
    assert.equal(archivePathWithFilters(""), "/archive");
    assert.equal(
      archivePathWithFilters("calm reading", "design"),
      "/archive?q=calm+reading&tag=design",
    );
    assert.equal(archivePathWithFilters("", "design"), "/archive?tag=design");
  });
});

describe("markdownExportPath", () => {
  it("forwards active archive filters to the export route", () => {
    assert.equal(markdownExportPath(""), "/api/export/markdown");
    assert.equal(
      markdownExportPath("notes", "design"),
      "/api/export/markdown?q=notes&tag=design",
    );
  });
});

describe("filterArchiveEntries", () => {
  const archive = [
    entry(),
    entry({
      title: "A field guide to tea",
      notes: "Buy the roasted hojicha",
      site_name: "Leaf Weekly",
      url: "https://tea.example.org/hojicha",
      highlights: [{ quote: "Steep cooler than coffee", note: null }],
    }),
  ];

  it("returns every entry for empty or whitespace queries", () => {
    assert.deepEqual(filterArchiveEntries(archive, ""), archive);
    assert.deepEqual(filterArchiveEntries(archive, "   "), archive);
    assert.deepEqual(filterArchiveEntries(archive, null), archive);
  });

  it("matches titles case-insensitively", () => {
    const matches = filterArchiveEntries(archive, "CALM READING");
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.title, "Calm reading notes");
  });

  it("matches article notes", () => {
    const matches = filterArchiveEntries(archive, "spacing advice");
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.title, "Calm reading notes");
  });

  it("matches site name, domain, and URL", () => {
    assert.equal(filterArchiveEntries(archive, "example journal").length, 1);
    assert.equal(filterArchiveEntries(archive, "example.com").length, 1);
    assert.equal(filterArchiveEntries(archive, "posts/calm-reading").length, 1);
    assert.equal(filterArchiveEntries(archive, "tea.example.org").length, 1);
  });

  it("matches highlight quotes", () => {
    const matches = filterArchiveEntries(archive, "margin for the eye");
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.title, "Calm reading notes");
  });

  it("matches highlight notes", () => {
    const matches = filterArchiveEntries(archive, "reader layout");
    assert.equal(matches.length, 1);
    assert.equal(matches[0]?.title, "Calm reading notes");
  });

  it("requires every term in a multi-word query", () => {
    assert.equal(filterArchiveEntries(archive, "calm margin").length, 1);
    assert.equal(filterArchiveEntries(archive, "calm hojicha").length, 0);
    assert.equal(filterArchiveEntries(archive, "steep cooler").length, 1);
  });

  it("returns no entries when nothing matches", () => {
    assert.deepEqual(filterArchiveEntries(archive, "xyzzy"), []);
  });
});
