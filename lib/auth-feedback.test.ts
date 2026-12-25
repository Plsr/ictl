import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  loginOAuthErrorCode,
  loginOAuthErrorMessage,
  loginRedirectUrl,
  oauthCallbackUrl,
  OAUTH_CANCELLED_MESSAGE,
  OAUTH_FAILED_MESSAGE,
  postAuthRedirectPath,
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
  it("builds a callback URL on the given origin", () => {
    assert.equal(
      oauthCallbackUrl("http://localhost:3000", null),
      "http://localhost:3000/auth/callback",
    );
  });

  it("attaches a sanitized next path when it is not the home page", () => {
    assert.equal(
      oauthCallbackUrl("https://ictl.vercel.app", "/archive?q=https://example.com"),
      "https://ictl.vercel.app/auth/callback?next=%2Farchive%3Fq%3Dhttps%3A%2F%2Fexample.com",
    );
  });

  it("omits next when it is missing, home, or an open redirect", () => {
    assert.equal(
      oauthCallbackUrl("http://localhost:3000", "/"),
      "http://localhost:3000/auth/callback",
    );
    assert.equal(
      oauthCallbackUrl("http://localhost:3000", "https://evil.example/phish"),
      "http://localhost:3000/auth/callback",
    );
    assert.equal(
      oauthCallbackUrl("http://localhost:3000", "//evil.example"),
      "http://localhost:3000/auth/callback",
    );
    assert.equal(
      oauthCallbackUrl("http://localhost:3000", "/\\evil.example"),
      "http://localhost:3000/auth/callback",
    );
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
