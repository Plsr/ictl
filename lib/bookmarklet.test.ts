import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BOOKMARKLET_LABEL,
  ICTL_FALLBACK_ORIGIN,
  bookmarkletHref,
  bookmarkletOrigin,
} from "./bookmarklet";

describe("bookmarkletOrigin", () => {
  it("keeps http(s) origins and strips paths", () => {
    assert.equal(bookmarkletOrigin("https://ictl.vercel.app"), "https://ictl.vercel.app");
    assert.equal(
      bookmarkletOrigin("http://localhost:3000/save"),
      "http://localhost:3000",
    );
  });

  it("falls back when the origin is missing or unsafe", () => {
    assert.equal(bookmarkletOrigin(null), ICTL_FALLBACK_ORIGIN);
    assert.equal(bookmarkletOrigin(""), ICTL_FALLBACK_ORIGIN);
    assert.equal(bookmarkletOrigin("javascript:alert(1)"), ICTL_FALLBACK_ORIGIN);
    assert.equal(bookmarkletOrigin("https://user:pass@evil.example"), ICTL_FALLBACK_ORIGIN);
  });
});

describe("bookmarkletHref", () => {
  it("opens /save with the current page URL and title", () => {
    const href = bookmarkletHref("https://ictl.vercel.app");
    assert.equal(href.startsWith("javascript:"), true);
    assert.match(href, /\/save\?url=/);
    assert.match(href, /encodeURIComponent\(location\.href\)/);
    assert.match(href, /encodeURIComponent\(document\.title\)/);
    assert.match(href, /window\.open/);
    assert.match(href, /https:\/\/ictl\.vercel\.app/);
    assert.equal(BOOKMARKLET_LABEL, "Save to ictl");
  });

  it("uses the provided origin and the production fallback", () => {
    assert.match(
      bookmarkletHref("http://localhost:3000"),
      /http:\/\/localhost:3000/,
    );
    assert.match(bookmarkletHref(undefined), /https:\/\/ictl\.vercel\.app/);
  });

  it("does not interpolate untrusted origin text into the script", () => {
    const href = bookmarkletHref('https://evil.example/"-alert(1)-"');
    assert.equal(href.includes("alert(1)"), false);
    assert.match(href, /https:\/\/evil\.example/);
  });
});
