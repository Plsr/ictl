import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeNextPath } from "./safe-next-path";
import {
  hasSaveQuery,
  saveLoginNextPath,
  savePathFromParams,
} from "./save-path";

describe("savePathFromParams", () => {
  it("returns /save when no share params are present", () => {
    assert.equal(savePathFromParams({}), "/save");
  });

  it("preserves url, title, and text for the login next path", () => {
    assert.equal(
      savePathFromParams({
        url: "https://example.com/a",
        title: "A story",
        text: "https://example.com/a",
      }),
      "/save?url=https%3A%2F%2Fexample.com%2Fa&title=A+story&text=https%3A%2F%2Fexample.com%2Fa",
    );
  });

  it("uses the first value when a param is repeated", () => {
    assert.equal(
      savePathFromParams({ url: ["https://example.com", "https://other.example"] }),
      "/save?url=https%3A%2F%2Fexample.com",
    );
  });
});

describe("saveLoginNextPath", () => {
  it("keeps the extracted URL and a short title", () => {
    assert.equal(
      saveLoginNextPath({
        url: "https://example.com/a",
        title: "A story",
        text: "https://example.com/a extra",
      }),
      "/save?url=https%3A%2F%2Fexample.com%2Fa&title=A+story",
    );
  });

  it("drops a long share text blob and stays within the next-path limit", () => {
    const nextPath = saveLoginNextPath({
      url: "https://example.com/story",
      title: "A long share",
      text: `https://example.com/story ${"note ".repeat(500)}`,
    });

    assert.equal(nextPath.includes("text="), false);
    assert.equal(nextPath.startsWith("/save?url="), true);
    assert.equal(nextPath.length <= 2048, true);
    assert.equal(sanitizeNextPath(nextPath), nextPath);
  });

  it("returns /save when no URL can be extracted", () => {
    assert.equal(saveLoginNextPath({ text: "no link here" }), "/save");
  });
});

describe("hasSaveQuery", () => {
  it("is false for a bare /save visit", () => {
    assert.equal(hasSaveQuery({}), false);
    assert.equal(hasSaveQuery({ url: "  " }), false);
  });

  it("is true when any share field is present", () => {
    assert.equal(hasSaveQuery({ url: "https://example.com" }), true);
    assert.equal(hasSaveQuery({ text: "https://example.com" }), true);
    assert.equal(hasSaveQuery({ title: "Hello" }), true);
  });
});
