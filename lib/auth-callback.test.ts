import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AUTH_LAST_CODE_COOKIE,
  AUTH_LAST_CODE_COOKIE_MAX_AGE,
  authLastCodeMatches,
  hashAuthCode,
  serializeAuthLastCodeCookie,
} from "./auth-callback";

describe("auth last code cookie", () => {
  it("hashes the exchanged code and matches only that digest", () => {
    const digest = hashAuthCode("oauth-code-1");
    assert.equal(digest.length, 64);
    assert.equal(authLastCodeMatches(digest, "oauth-code-1"), true);
    assert.equal(authLastCodeMatches(digest, "oauth-code-2"), false);
    assert.equal(authLastCodeMatches(null, "oauth-code-1"), false);
  });

  it("serializes an HttpOnly callback cookie for the last exchanged code", () => {
    assert.equal(
      serializeAuthLastCodeCookie("oauth-code-1", { secure: true }),
      `${AUTH_LAST_CODE_COOKIE}=${hashAuthCode("oauth-code-1")}; Path=/auth/callback; Max-Age=${AUTH_LAST_CODE_COOKIE_MAX_AGE}; SameSite=Lax; HttpOnly; Secure`,
    );
  });
});
