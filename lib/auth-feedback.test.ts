import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applySignupSuccess,
  existingAccountGuidance,
  idleSubmitLabel,
  interpretSignUpResult,
  nextAuthAttempt,
  passwordAfterSignupSuccessEdit,
  preservedLoginFields,
  isObfuscatedExistingUser,
  mapAuthError,
  parseAuthIntent,
  pendingSubmitLabel,
  signUpConfirmationMessage,
  validateAuthFields,
} from "./auth-feedback";

describe("parseAuthIntent", () => {
  it("treats signup as the only non-default intent", () => {
    assert.equal(parseAuthIntent("signup"), "signup");
    assert.equal(parseAuthIntent("signin"), "signin");
    assert.equal(parseAuthIntent(null), "signin");
    assert.equal(parseAuthIntent("other"), "signin");
  });
});

describe("validateAuthFields", () => {
  it("requires an email address", () => {
    assert.equal(validateAuthFields("", "secret1", "signin"), "Enter your email address.");
    assert.equal(validateAuthFields("   ", "secret1", "signup"), "Enter your email address.");
  });

  it("rejects a malformed email", () => {
    assert.equal(
      validateAuthFields("not-an-email", "secret1", "signin"),
      "Enter a valid email address.",
    );
    assert.equal(
      validateAuthFields("reader@", "secret1", "signup"),
      "Enter a valid email address.",
    );
  });

  it("requires a password", () => {
    assert.equal(
      validateAuthFields("reader@example.com", "", "signin"),
      "Enter your password.",
    );
  });

  it("rejects a short sign-up password", () => {
    assert.equal(
      validateAuthFields("reader@example.com", "12345", "signup"),
      "Password must be at least 6 characters.",
    );
  });

  it("accepts a complete sign-in or sign-up payload", () => {
    assert.equal(validateAuthFields("reader@example.com", "secret1", "signin"), null);
    assert.equal(validateAuthFields(" reader@example.com ", "secret1", "signup"), null);
  });
});

describe("mapAuthError", () => {
  it("maps invalid credentials", () => {
    assert.equal(
      mapAuthError({ message: "Invalid login credentials", status: 400 }, "signin"),
      "Email or password is incorrect.",
    );
  });

  it("maps unconfirmed email", () => {
    assert.equal(
      mapAuthError({ message: "Email not confirmed", code: "email_not_confirmed" }, "signin"),
      "Confirm your email before signing in. Check your inbox for the link.",
    );
  });

  it("maps an already registered email", () => {
    assert.equal(
      mapAuthError({ message: "User already registered" }, "signup"),
      "An account with this email already exists. Try signing in.",
    );
  });

  it("maps short or weak passwords", () => {
    assert.equal(
      mapAuthError(
        { message: "Password should be at least 6 characters.", name: "AuthWeakPasswordError" },
        "signup",
      ),
      "Password should be at least 6 characters.",
    );
  });

  it("maps request and email rate limits", () => {
    assert.equal(
      mapAuthError({ message: "Request rate limit reached", status: 429 }, "signin"),
      "Too many attempts. Wait a moment and try again.",
    );
    assert.equal(
      mapAuthError(
        { message: "Email rate limit exceeded", code: "over_email_send_rate_limit" },
        "signup",
      ),
      "Could not send the confirmation email. Wait a few minutes and try again.",
    );
  });

  it("falls back for unexpected auth errors", () => {
    assert.equal(mapAuthError({ message: "AuthApiError: boom" }, "signin"), "Something went wrong. Please try again.");
    assert.equal(mapAuthError(null, "signup"), "Something went wrong. Please try again.");
  });
});

describe("interpretSignUpResult", () => {
  it("treats a returned session as an immediate sign-in", () => {
    assert.deepEqual(
      interpretSignUpResult({
        email: "reader@example.com",
        session: { access_token: "token" },
        user: { identities: [{ id: "email" }] },
      }),
      { kind: "session" },
    );
  });

  it("asks the user to check email after a new sign-up", () => {
    assert.deepEqual(
      interpretSignUpResult({
        email: "reader@example.com",
        session: null,
        user: { identities: [{ id: "email" }] },
      }),
      {
        kind: "confirm",
        message: signUpConfirmationMessage("reader@example.com"),
      },
    );
  });

  it("surfaces guidance when Supabase returns an obfuscated existing user", () => {
    assert.equal(isObfuscatedExistingUser({ identities: [] }), true);
    assert.deepEqual(
      interpretSignUpResult({
        email: "reader@example.com",
        session: null,
        user: { identities: [] },
      }),
      {
        kind: "existing",
        message: existingAccountGuidance("reader@example.com"),
      },
    );
  });
});

describe("submit labels", () => {
  it("uses distinct idle and pending copy for each mode", () => {
    assert.equal(idleSubmitLabel("signin"), "Sign in →");
    assert.equal(idleSubmitLabel("signup"), "Create account →");
    assert.equal(pendingSubmitLabel("signin"), "Signing in…");
    assert.equal(pendingSubmitLabel("signup"), "Creating account…");
  });
});

describe("preservedLoginFields", () => {
  it("keeps the typed email and password after a failed submission", () => {
    assert.deepEqual(
      preservedLoginFields({
        email: "reader@example.com",
        password: "secret1",
        outcome: "error",
      }),
      { email: "reader@example.com", password: "secret1" },
    );
  });

  it("clears the password after a successful sign-up confirmation", () => {
    assert.deepEqual(
      preservedLoginFields({
        email: " reader@example.com ",
        password: "secret1",
        outcome: "success",
      }),
      { email: "reader@example.com", password: "" },
    );
  });

  it("keeps a newly typed password after sign-up success is cleared once", () => {
    const cleared = preservedLoginFields({
      email: "reader@example.com",
      password: "secret1",
      outcome: "success",
    });
    assert.equal(cleared.password, "");
    assert.equal(passwordAfterSignupSuccessEdit(cleared.password, "n"), "n");
    assert.equal(passwordAfterSignupSuccessEdit(cleared.password, "new-secret"), "new-secret");
  });
});

describe("applySignupSuccess", () => {
  it("clears the password and shows the banner for two identical consecutive successes", () => {
    const message = signUpConfirmationMessage("reader@example.com");
    const firstState = {
      status: "success" as const,
      intent: "signup" as const,
      message,
      email: "reader@example.com",
      attempt: nextAuthAttempt({ status: "idle", attempt: 0 }),
    };
    const first = applySignupSuccess(
      {
        handledAttempt: null,
        dismissedAttempt: null,
        email: "reader@example.com",
        password: "secret1",
      },
      firstState,
    );

    assert.equal(first.password, "");
    assert.equal(first.showBanner, true);

    const second = applySignupSuccess(
      {
        handledAttempt: first.handledAttempt,
        dismissedAttempt: first.handledAttempt,
        email: first.email,
        password: "new-secret",
      },
      {
        ...firstState,
        attempt: nextAuthAttempt(firstState),
      },
    );

    assert.equal(second.password, "");
    assert.equal(second.showBanner, true);
    assert.equal(second.handledAttempt, 2);
  });
});
