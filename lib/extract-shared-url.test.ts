import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractSharedUrl } from "./extract-shared-url";

describe("extractSharedUrl", () => {
  it("prefers a valid url param", () => {
    assert.equal(
      extractSharedUrl({
        url: "https://example.com/article",
        text: "https://other.example/ignored",
      }),
      "https://example.com/article",
    );
  });

  it("reads the first http(s) URL from text when url is missing", () => {
    assert.equal(
      extractSharedUrl({
        text: "Read this later https://example.com/story and https://second.example",
      }),
      "https://example.com/story",
    );
    assert.equal(
      extractSharedUrl({
        url: "",
        text: "http://news.example/a",
      }),
      "http://news.example/a",
    );
  });

  it("does not swallow trailing text after a leading URL", () => {
    assert.equal(
      extractSharedUrl({
        text: "https://example.com/story Read this later",
      }),
      "https://example.com/story",
    );
    assert.equal(
      extractSharedUrl({
        text: "https://example.com/story\nMore notes",
      }),
      "https://example.com/story",
    );
    assert.equal(
      extractSharedUrl({
        url: "https://example.com/story Read this later",
      }),
      "https://example.com/story",
    );
  });

  it("falls back to text when url is not a web URL", () => {
    assert.equal(
      extractSharedUrl({
        url: "not a link",
        text: "Shared: https://example.com/from-text",
      }),
      "https://example.com/from-text",
    );
  });

  it("strips unmatched trailing punctuation from URLs found in text", () => {
    assert.equal(
      extractSharedUrl({
        text: "See https://example.com/path).",
      }),
      "https://example.com/path",
    );
    assert.equal(
      extractSharedUrl({
        text: "See https://example.com/path]",
      }),
      "https://example.com/path",
    );
  });

  it("keeps balanced trailing parentheses and brackets", () => {
    assert.equal(
      extractSharedUrl({
        text: "See https://en.wikipedia.org/wiki/Next.js_(framework)",
      }),
      "https://en.wikipedia.org/wiki/Next.js_(framework)",
    );
    assert.equal(
      extractSharedUrl({
        url: "https://en.wikipedia.org/wiki/Next.js_(framework)",
      }),
      "https://en.wikipedia.org/wiki/Next.js_(framework)",
    );
    assert.equal(
      extractSharedUrl({
        text: "See https://example.com/path[draft]",
      }),
      "https://example.com/path[draft]",
    );
  });

  it("rejects non-http schemes and empty payloads", () => {
    assert.equal(extractSharedUrl({ url: "javascript:alert(1)" }), null);
    assert.equal(extractSharedUrl({ url: "ftp://example.com/file" }), null);
    assert.equal(extractSharedUrl({ text: "no link here" }), null);
    assert.equal(extractSharedUrl({}), null);
    assert.equal(extractSharedUrl({ url: null, text: null }), null);
  });

  it("trims whitespace around a bare shared URL", () => {
    assert.equal(
      extractSharedUrl({ url: "  https://example.com/trimmed  " }),
      "https://example.com/trimmed",
    );
  });

  it("preserves trailing punctuation on a complete url param", () => {
    assert.equal(
      extractSharedUrl({ url: "https://en.wikipedia.org/wiki/Yahoo!" }),
      "https://en.wikipedia.org/wiki/Yahoo!",
    );
    assert.equal(
      extractSharedUrl({ text: "Check out https://example.com/post!" }),
      "https://example.com/post",
    );
  });

  it("strips stray punctuation from a lone URL in text", () => {
    assert.equal(
      extractSharedUrl({ text: "https://example.com/story)." }),
      "https://example.com/story",
    );
  });

  it("keeps apostrophes inside shared text URLs", () => {
    assert.equal(
      extractSharedUrl({
        text: "https://en.wikipedia.org/wiki/Don't_Look_Up",
      }),
      "https://en.wikipedia.org/wiki/Don't_Look_Up",
    );
    assert.equal(
      extractSharedUrl({
        text: "Read https://en.wikipedia.org/wiki/Don't_Look_Up!",
      }),
      "https://en.wikipedia.org/wiki/Don't_Look_Up",
    );
  });

  it("extracts a parenthesized Wikipedia URL from prose", () => {
    assert.equal(
      extractSharedUrl({
        text: "See (https://en.wikipedia.org/wiki/Next.js_(framework)).",
      }),
      "https://en.wikipedia.org/wiki/Next.js_(framework)",
    );
  });

  it("stops a shared text URL at angle brackets", () => {
    assert.equal(
      extractSharedUrl({
        text: "<https://example.com/story>—recommended",
      }),
      "https://example.com/story",
    );
  });
});
