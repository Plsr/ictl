import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AUTH_NEXT_COOKIE,
  AUTH_NEXT_COOKIE_MAX_AGE,
  clearAuthNextCookie,
  loginOAuthErrorCode,
  loginOAuthErrorMessage,
  loginRedirectUrl,
  oauthCallbackUrl,
  OAUTH_CANCELLED_MESSAGE,
  OAUTH_FAILED_MESSAGE,
  postAuthRedirectPath,
  preservedAuthNextPath,
  readAuthNextCookie,
  resolveAuthNextPath,
  serializeAuthNextCookie,
} from "./auth-feedback";

describe("loginOAuthErrorCode", () => {
  it("maps cancelled and access_denied to cancelled", () => {
    assert.equal(loginOAuthErrorCode("cancelled"), "cancelled");
    assert.equal(loginOAuthErrorCode("access_denied"), "cancelled");
    assert.equal(loginOAuthErrorCode("  access_denied  "), "cancelled");
  });

  it("maps oauth_failed and unknown codes to oauth_failed", () => {
    assert.equal(loginOAuthErrorCode("oauth_failed"), "oauth_failed");
    assert.equal(loginOAuthErrorCode("server_error"), "oauth_failed");
    assert.equal(loginOAuthErrorCode("temporarily_unavailable"), "oauth_failed");
  });

  it("treats empty and missing values as no error", () => {
    assert.equal(loginOAuthErrorCode(null), null);
    assert.equal(loginOAuthErrorCode(undefined), null);
    assert.equal(loginOAuthErrorCode(""), null);
    assert.equal(loginOAuthErrorCode("   "), null);
  });
});

describe("loginOAuthErrorMessage", () => {
  it("returns the cancelled copy for cancelled and access_denied", () => {
    assert.equal(loginOAuthErrorMessage("cancelled"), OAUTH_CANCELLED_MESSAGE);
    assert.equal(loginOAuthErrorMessage("access_denied"), OAUTH_CANCELLED_MESSAGE);
  });

  it("returns the failure copy for oauth_failed and unknown codes", () => {
    assert.equal(loginOAuthErrorMessage("oauth_failed"), OAUTH_FAILED_MESSAGE);
    assert.equal(loginOAuthErrorMessage("server_error"), OAUTH_FAILED_MESSAGE);
  });

  it("returns null when there is no error code", () => {
    assert.equal(loginOAuthErrorMessage(null), null);
    assert.equal(loginOAuthErrorMessage(""), null);
  });
});

describe("oauthCallbackUrl", () => {
  it("builds an exact callback URL with no query string", () => {
    assert.equal(
      oauthCallbackUrl("http://localhost:3000"),
      "http://localhost:3000/auth/callback",
    );
    assert.equal(
      oauthCallbackUrl("https://ictl.vercel.app"),
      "https://ictl.vercel.app/auth/callback",
    );
  });
});

describe("auth next cookie", () => {
  it("serializes a sanitized next path for later callback use", () => {
    assert.equal(
      serializeAuthNextCookie("/archive?q=https://example.com", { secure: false }),
      `${AUTH_NEXT_COOKIE}=${encodeURIComponent("/archive?q=https://example.com")}; Path=/; Max-Age=${AUTH_NEXT_COOKIE_MAX_AGE}; SameSite=Lax`,
    );
    assert.equal(
      serializeAuthNextCookie("/save?url=https://example.com", { secure: true }),
      `${AUTH_NEXT_COOKIE}=${encodeURIComponent("/save?url=https://example.com")}; Path=/; Max-Age=${AUTH_NEXT_COOKIE_MAX_AGE}; SameSite=Lax; Secure`,
    );
  });

  it("clears the cookie when next is missing, home, or unsafe", () => {
    const cleared =
      `${AUTH_NEXT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    assert.equal(serializeAuthNextCookie(null, { secure: false }), cleared);
    assert.equal(serializeAuthNextCookie("/", { secure: false }), cleared);
    assert.equal(
      serializeAuthNextCookie("https://evil.example/phish", { secure: false }),
      cleared,
    );
    assert.equal(
      serializeAuthNextCookie("//evil.example", { secure: false }),
      cleared,
    );
    assert.equal(clearAuthNextCookie({ secure: true }), `${cleared}; Secure`);
  });

  it("reads and sanitizes a stored next path", () => {
    assert.equal(readAuthNextCookie("/articles/id"), "/articles/id");
    assert.equal(readAuthNextCookie("https://evil.example"), null);
    assert.equal(readAuthNextCookie("//evil.example"), null);
    assert.equal(readAuthNextCookie(""), null);
  });

  it("keeps percent-encoded query params after one cookie decode", () => {
    const nextPath =
      "/save?url=https%3A%2F%2Fexample.com%2F%3Fa%3D1%26b%3D2";
    const encodedForDocumentCookie = encodeURIComponent(nextPath);
    const decodedByNextCookies = decodeURIComponent(encodedForDocumentCookie);

    assert.equal(decodedByNextCookies, nextPath);
    assert.equal(readAuthNextCookie(decodedByNextCookies), nextPath);
    assert.equal(
      serializeAuthNextCookie(nextPath, { secure: false }),
      `${AUTH_NEXT_COOKIE}=${encodedForDocumentCookie}; Path=/; Max-Age=${AUTH_NEXT_COOKIE_MAX_AGE}; SameSite=Lax`,
    );
  });

  it("prefers the cookie and falls back to a sanitized query next path", () => {
    assert.equal(
      resolveAuthNextPath("/archive", "/save?url=https://example.com"),
      "/archive",
    );
    assert.equal(
      resolveAuthNextPath(null, "/save?url=https://example.com"),
      "/save?url=https://example.com",
    );
    assert.equal(resolveAuthNextPath("https://evil.example", "//evil.example"), null);
    assert.equal(preservedAuthNextPath("/"), null);
  });
});

describe("loginRedirectUrl", () => {
  it("builds a login URL with the mapped error code", () => {
    assert.equal(
      loginRedirectUrl("http://localhost:3000", { error: "cancelled" }),
      "http://localhost:3000/login?error=cancelled",
    );
    assert.equal(
      loginRedirectUrl("http://localhost:3000", { error: "oauth_failed" }),
      "http://localhost:3000/login?error=oauth_failed",
    );
  });

  it("keeps a valid next path when bouncing back to login", () => {
    assert.equal(
      loginRedirectUrl("https://ictl.vercel.app", {
        error: "cancelled",
        nextPath: "/save?url=https://example.com",
      }),
      "https://ictl.vercel.app/login?error=cancelled&next=%2Fsave%3Furl%3Dhttps%3A%2F%2Fexample.com",
    );
  });

  it("drops unsafe next paths so login cannot open-redirect", () => {
    assert.equal(
      loginRedirectUrl("http://localhost:3000", {
        error: "oauth_failed",
        nextPath: "https://evil.example/phish",
      }),
      "http://localhost:3000/login?error=oauth_failed",
    );
    assert.equal(
      loginRedirectUrl("http://localhost:3000", {
        error: "oauth_failed",
        nextPath: "//evil.example",
      }),
      "http://localhost:3000/login?error=oauth_failed",
    );
    assert.equal(
      loginRedirectUrl("http://localhost:3000", {
        error: "cancelled",
        nextPath: "/",
      }),
      "http://localhost:3000/login?error=cancelled",
    );
  });
});

describe("postAuthRedirectPath", () => {
  it("returns a safe internal path after a successful callback", () => {
    assert.equal(postAuthRedirectPath("/articles/id"), "/articles/id");
    assert.equal(postAuthRedirectPath("/"), "/");
  });

  it("falls back to home for missing or unsafe next paths", () => {
    assert.equal(postAuthRedirectPath(null), "/");
    assert.equal(postAuthRedirectPath("https://evil.example"), "/");
    assert.equal(postAuthRedirectPath("//evil.example"), "/");
  });
});
