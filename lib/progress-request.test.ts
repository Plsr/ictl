import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseArticleId,
  parseProgressBody,
  parseProgressJson,
  parseProgressValue,
} from "./progress-request";

const ARTICLE_ID = "550e8400-e29b-41d4-a716-446655440000";

describe("parseArticleId", () => {
  it("accepts UUIDs and rejects other ids", () => {
    assert.equal(parseArticleId(ARTICLE_ID), ARTICLE_ID);
    assert.equal(parseArticleId("not-a-uuid"), null);
    assert.equal(parseArticleId(""), null);
  });
});

describe("parseProgressValue", () => {
  it("accepts integers from 0 to 100", () => {
    assert.equal(parseProgressValue(0), 0);
    assert.equal(parseProgressValue(42), 42);
    assert.equal(parseProgressValue(100), 100);
  });

  it("rejects non-integers and out-of-range values", () => {
    assert.equal(parseProgressValue(42.5), null);
    assert.equal(parseProgressValue(-1), null);
    assert.equal(parseProgressValue(101), null);
    assert.equal(parseProgressValue("42"), null);
    assert.equal(parseProgressValue(Number.NaN), null);
    assert.equal(parseProgressValue(null), null);
  });
});

describe("parseProgressBody", () => {
  it("reads an integer progress field", () => {
    assert.equal(parseProgressBody({ progress: 17 }), 17);
  });

  it("rejects malformed bodies", () => {
    assert.equal(parseProgressBody(null), null);
    assert.equal(parseProgressBody([]), null);
    assert.equal(parseProgressBody({}), null);
    assert.equal(parseProgressBody({ progress: "17" }), null);
    assert.equal(parseProgressBody({ progress: 17.2 }), null);
  });
});

describe("parseProgressJson", () => {
  it("parses a valid JSON body", () => {
    assert.equal(parseProgressJson('{"progress":42}'), 42);
  });

  it("returns null for malformed JSON", () => {
    assert.equal(parseProgressJson("{"), null);
    assert.equal(parseProgressJson(""), null);
    assert.equal(parseProgressJson("null"), null);
  });
});
