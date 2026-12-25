import { safeNextPath } from "./safe-next-path";

export const OAUTH_CANCELLED_MESSAGE =
  "GitHub sign-in was cancelled. Try again whenever you're ready.";

export const OAUTH_FAILED_MESSAGE =
  "Couldn't complete GitHub sign-in. Please try again.";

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

export function oauthCallbackUrl(
  origin: string,
  nextPath: string | null | undefined,
): string {
  const url = new URL("/auth/callback", origin);
  const safeNext = preservedNextPath(nextPath);
  if (safeNext) {
    url.searchParams.set("next", safeNext);
  }
  return url.toString();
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

function preservedNextPath(nextPath: string | null | undefined): string | null {
  const safeNext = safeNextPath(nextPath);
  if (!safeNext || safeNext === "/") {
    return null;
  }
  return safeNext;
}
