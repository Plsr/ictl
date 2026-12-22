import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hasSaveQuery, savePathFromParams } from "./save-path";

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
