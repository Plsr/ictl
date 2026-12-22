import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { safeNextPath, sanitizeNextPath } from "./safe-next-path";

describe("safeNextPath", () => {
  it("keeps internal article paths", () => {
    assert.equal(
      safeNextPath("/articles/550e8400-e29b-41d4-a716-446655440000"),
      "/articles/550e8400-e29b-41d4-a716-446655440000",
    );
    assert.equal(safeNextPath("/articles/id?x=1#top"), "/articles/id?x=1#top");
  });

  it("keeps archive searches whose query contains a URL", () => {
    assert.equal(
      safeNextPath("/archive?q=https%3A%2F%2Fexample.com"),
      "/archive?q=https%3A%2F%2Fexample.com",
    );
    assert.equal(
      safeNextPath("/archive?q=https://example.com"),
      "/archive?q=https://example.com",
    );
  });

  it("rejects absolute, protocol-relative, and backslash redirects", () => {
    assert.equal(safeNextPath("https://evil.example/phish"), null);
    assert.equal(safeNextPath("https://evil.com"), null);
    assert.equal(safeNextPath("//evil.example"), null);
    assert.equal(safeNextPath("//evil.com"), null);
    assert.equal(safeNextPath("/\\evil.example"), null);
    assert.equal(safeNextPath("/\\evil.com"), null);
    assert.equal(safeNextPath("/%2F%2Fevil.example"), null);
    assert.equal(safeNextPath("/%2f/evil.com"), null);
    assert.equal(safeNextPath("/%5Cevil.example"), null);
    assert.equal(safeNextPath("/%0A/evil.example"), null);
    assert.equal(safeNextPath("articles/id"), null);
    assert.equal(safeNextPath(""), null);
    assert.equal(safeNextPath(null), null);
  });
});

describe("sanitizeNextPath", () => {
  it("keeps a quick-save return path whose query contains a URL", () => {
    assert.equal(
      sanitizeNextPath("/save?url=https://example.com"),
      "/save?url=https://example.com",
    );
    assert.equal(
      sanitizeNextPath("/save?url=https%3A%2F%2Fexample.com&title=Hello"),
      "/save?url=https%3A%2F%2Fexample.com&title=Hello",
    );
  });

  it("rejects open-redirect payloads", () => {
    assert.equal(sanitizeNextPath("//evil.com"), null);
    assert.equal(sanitizeNextPath("/\\evil.com"), null);
    assert.equal(sanitizeNextPath("https://evil.com"), null);
    assert.equal(sanitizeNextPath("https://evil.com/phish"), null);
    assert.equal(sanitizeNextPath("/\\/evil.com"), null);
  });
});

