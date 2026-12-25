import { safeNextPath, sanitizeNextPath } from "./safe-next-path";

export const OAUTH_CANCELLED_MESSAGE =
  "GitHub sign-in was cancelled. Try again whenever you're ready.";

export const OAUTH_FAILED_MESSAGE =
  "Couldn't complete GitHub sign-in. Please try again.";

export const AUTH_NEXT_COOKIE = "ictl_auth_next";
export const AUTH_NEXT_COOKIE_MAX_AGE = 600;

export type LoginOAuthError = "cancelled" | "oauth_failed";

/**
 * Map a login or callback error code to the two UI states.
 * Empty values are not errors. `cancelled` and `access_denied` are cancellations;
 * every other present code is treated as a failed OAuth attempt.
 */
export function loginOAuthErrorCode(
  value: string | null | undefined,
): LoginOAuthError | null {
  if (typeof value !== "string") {
    return null;
  }

  const code = value.trim();
  if (!code) {
    return null;
  }

  if (code === "cancelled" || code === "access_denied") {
    return "cancelled";
  }

  return "oauth_failed";
}

export function loginOAuthErrorMessage(
  value: string | null | undefined,
): string | null {
  const code = loginOAuthErrorCode(value);
  if (code === "cancelled") {
    return OAUTH_CANCELLED_MESSAGE;
  }
  if (code === "oauth_failed") {
    return OAUTH_FAILED_MESSAGE;
  }
  return null;
}

export function oauthCallbackUrl(origin: string): string {
  return new URL("/auth/callback", origin).toString();
}

export function loginRedirectUrl(
  origin: string,
  options: {
    error?: LoginOAuthError | null;
    nextPath?: string | null;
  } = {},
): string {
  const url = new URL("/login", origin);
  if (options.error) {
    url.searchParams.set("error", options.error);
  }
  const safeNext = preservedNextPath(options.nextPath);
  if (safeNext) {
    url.searchParams.set("next", safeNext);
  }
  return url.toString();
}

export function postAuthRedirectPath(
  nextPath: string | null | undefined,
): string {
  return safeNextPath(nextPath) ?? "/";
}

export function preservedAuthNextPath(
  nextPath: string | null | undefined,
): string | null {
  return preservedNextPath(nextPath);
}

export function serializeAuthNextCookie(
  nextPath: string | null | undefined,
  options: { secure: boolean },
): string {
  const safeNext = preservedNextPath(nextPath);
  if (!safeNext) {
    return clearAuthNextCookie(options);
  }

  return serializeCookie(AUTH_NEXT_COOKIE, encodeURIComponent(safeNext), {
    maxAge: AUTH_NEXT_COOKIE_MAX_AGE,
    secure: options.secure,
  });
}

export function clearAuthNextCookie(options: { secure: boolean }): string {
  return serializeCookie(AUTH_NEXT_COOKIE, "", {
    maxAge: 0,
    secure: options.secure,
  });
}

export function readAuthNextCookie(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string" || value.length === 0) {
    return null;
  }

  try {
    return preservedNextPath(decodeURIComponent(value));
  } catch {
    return preservedNextPath(value);
  }
}

export function resolveAuthNextPath(
  cookieValue: string | null | undefined,
  queryValue: string | null | undefined,
): string | null {
  return (
    readAuthNextCookie(cookieValue) ??
    preservedNextPath(sanitizeNextPath(queryValue) ?? queryValue)
  );
}

function preservedNextPath(nextPath: string | null | undefined): string | null {
  const safeNext = safeNextPath(nextPath);
  if (!safeNext || safeNext === "/") {
    return null;
  }
  return safeNext;
}

function serializeCookie(
  name: string,
  value: string,
  options: { maxAge: number; secure: boolean },
): string {
  const parts = [
    `${name}=${value}`,
    "Path=/",
    `Max-Age=${options.maxAge}`,
    "SameSite=Lax",
  ];
  if (options.secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}
