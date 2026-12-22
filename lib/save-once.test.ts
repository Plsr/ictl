import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { saveArticleOnce, type SaveOnceResult } from "./save-once";

const article = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  url: "https://example.com/once",
  title: "Once",
  site_name: "example.com",
  reading_time_minutes: 3,
  created_at: "2026-12-22T00:00:00.000Z",
};

describe("saveArticleOnce", () => {
  it("reuses an in-flight save for the same URL", async () => {
    let calls = 0;
    const save = async (): Promise<SaveOnceResult> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { ok: true, article };
    };

    const [first, second] = await Promise.all([
      saveArticleOnce(article.url, save),
      saveArticleOnce(article.url, save),
    ]);

    assert.equal(calls, 1);
    assert.deepEqual(first, second);
    assert.equal(first.ok, true);
  });

  it("returns a cached success without saving again", async () => {
    let calls = 0;
    const save = async (): Promise<SaveOnceResult> => {
      calls += 1;
      return { ok: true, article: { ...article, url: "https://example.com/cached" } };
    };

    await saveArticleOnce("https://example.com/cached", save);
    await saveArticleOnce("https://example.com/cached", save);
    assert.equal(calls, 1);
  });

  it("allows a retry after a failure", async () => {
    let calls = 0;
    const save = async (): Promise<SaveOnceResult> => {
      calls += 1;
      if (calls === 1) {
        return { ok: false, error: "Could not save that article." };
      }
      return { ok: true, article: { ...article, url: "https://example.com/retry" } };
    };

    const first = await saveArticleOnce("https://example.com/retry", save);
    const second = await saveArticleOnce("https://example.com/retry", save);
    assert.equal(first.ok, false);
    assert.equal(second.ok, true);
    assert.equal(calls, 2);
  });
});
