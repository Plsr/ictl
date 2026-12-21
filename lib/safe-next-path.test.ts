import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { safeNextPath } from "./safe-next-path";

describe("safeNextPath", () => {
  it("keeps internal article paths", () => {
    assert.equal(
      safeNextPath("/articles/550e8400-e29b-41d4-a716-446655440000"),
      "/articles/550e8400-e29b-41d4-a716-446655440000",
    );
    assert.equal(safeNextPath("/articles/id?x=1#top"), "/articles/id?x=1#top");
  });

  it("rejects absolute, protocol-relative, and backslash redirects", () => {
    assert.equal(safeNextPath("https://evil.example/phish"), null);
    assert.equal(safeNextPath("//evil.example"), null);
    assert.equal(safeNextPath("/\\evil.example"), null);
    assert.equal(safeNextPath("/%2F%2Fevil.example"), null);
    assert.equal(safeNextPath("/%5Cevil.example"), null);
    assert.equal(safeNextPath("/%0A/evil.example"), null);
    assert.equal(safeNextPath("articles/id"), null);
    assert.equal(safeNextPath(""), null);
    assert.equal(safeNextPath(null), null);
  });
});
