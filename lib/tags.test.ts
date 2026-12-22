import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  TAG_MAX_LENGTH,
  TAGS_MAX_COUNT,
  formatTagsForInput,
  normalizeTag,
  normalizeTagParam,
  normalizeTags,
  normalizeTagsUncapped,
  parseTagDraft,
  queuePathWithTag,
  uniqueSortedTags,
} from "./tags";

describe("normalizeTag", () => {
  it("trims, lowercases, and keeps simple tags", () => {
    assert.equal(normalizeTag("  Design  "), "design");
    assert.equal(normalizeTag("reading"), "reading");
  });

  it("strips a leading hash", () => {
    assert.equal(normalizeTag("#Archive"), "archive");
    assert.equal(normalizeTag("  #notes"), "notes");
  });

  it("replaces spaces with hyphens", () => {
    assert.equal(normalizeTag("long read"), "long-read");
    assert.equal(normalizeTag("  deep   work "), "deep-work");
  });

  it("keeps letters, digits, hyphens, and underscores only", () => {
    assert.equal(normalizeTag("c++ notes!"), "c-notes");
    assert.equal(normalizeTag("foo_bar-1"), "foo_bar-1");
    assert.equal(normalizeTag("über"), "ber");
  });

  it("collapses repeated hyphens and trims edge hyphens", () => {
    assert.equal(normalizeTag("--hello---world--"), "hello-world");
    assert.equal(normalizeTag(" - spaced - "), "spaced");
  });

  it("returns null for empty or punctuation-only input", () => {
    assert.equal(normalizeTag(""), null);
    assert.equal(normalizeTag("   "), null);
    assert.equal(normalizeTag("#"), null);
    assert.equal(normalizeTag("!!!"), null);
    assert.equal(normalizeTag("---"), null);
  });

  it("caps tags at 32 characters and trims a trailing hyphen after the cut", () => {
    assert.equal(normalizeTag("a".repeat(40)), "a".repeat(TAG_MAX_LENGTH));
    assert.equal(
      normalizeTag(`${"a".repeat(31)}-bcd`),
      "a".repeat(31),
    );
  });
});

describe("normalizeTags", () => {
  it("splits strings on commas and whitespace", () => {
    assert.deepEqual(normalizeTags("Design, long read  notes"), [
      "design",
      "long",
      "read",
      "notes",
    ]);
    assert.deepEqual(normalizeTags("foo,bar, baz"), ["foo", "bar", "baz"]);
  });

  it("normalizes array input", () => {
    assert.deepEqual(normalizeTags(["#One", "Two Words", ""]), [
      "one",
      "two-words",
    ]);
  });

  it("deduplicates while preserving first-seen order", () => {
    assert.deepEqual(normalizeTags("beta, alpha, #beta, ALPHA"), [
      "beta",
      "alpha",
    ]);
  });

  it("drops invalid pieces", () => {
    assert.deepEqual(normalizeTags("ok, !!!, , also"), ["ok", "also"]);
  });

  it("caps the list at 20 tags", () => {
    const input = Array.from({ length: 25 }, (_, index) => `tag${index}`);
    const tags = normalizeTags(input);
    assert.equal(tags.length, TAGS_MAX_COUNT);
    assert.equal(tags[0], "tag0");
    assert.equal(tags[19], "tag19");
  });
});

describe("normalizeTagsUncapped", () => {
  it("keeps every unique tag so callers can reject overflow", () => {
    const input = Array.from({ length: 25 }, (_, index) => `tag${index}`);
    assert.equal(normalizeTagsUncapped(input).length, 25);
  });
});

describe("parseTagDraft", () => {
  it("splits on commas and keeps spaces inside a tag", () => {
    assert.deepEqual(parseTagDraft("long read, notes"), ["long-read", "notes"]);
    assert.deepEqual(parseTagDraft("long read"), ["long-read"]);
  });
});

describe("formatTagsForInput", () => {
  it("joins tags with comma and space", () => {
    assert.equal(formatTagsForInput(["design", "long-read"]), "design, long-read");
    assert.equal(formatTagsForInput([]), "");
  });
});

describe("normalizeTagParam", () => {
  it("normalizes the first query value", () => {
    assert.equal(normalizeTagParam(" Long Read "), "long-read");
    assert.equal(normalizeTagParam(["#Design", "ignored"]), "design");
  });

  it("returns null for missing or unusable values", () => {
    assert.equal(normalizeTagParam(undefined), null);
    assert.equal(normalizeTagParam(""), null);
    assert.equal(normalizeTagParam("!!!"), null);
  });
});

describe("uniqueSortedTags", () => {
  it("collects unique normalized tags in alphabetical order", () => {
    assert.deepEqual(
      uniqueSortedTags([
        ["zeta", "alpha"],
        ["alpha", "mu"],
      ]),
      ["alpha", "mu", "zeta"],
    );
  });
});

describe("queuePathWithTag", () => {
  it("omits the query when no tag is active", () => {
    assert.equal(queuePathWithTag(null), "/");
    assert.equal(queuePathWithTag(""), "/");
  });

  it("encodes the tag query", () => {
    assert.equal(queuePathWithTag("long-read"), "/?tag=long-read");
  });
});
