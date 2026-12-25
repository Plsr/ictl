import { createHash } from "node:crypto";

export const AUTH_LAST_CODE_COOKIE = "ictl_auth_last_code";
export const AUTH_LAST_CODE_COOKIE_MAX_AGE = 300;

export function hashAuthCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export function authLastCodeMatches(
  cookieValue: string | null | undefined,
  code: string,
): boolean {
  return typeof cookieValue === "string" && cookieValue === hashAuthCode(code);
}

export function serializeAuthLastCodeCookie(
  code: string,
  options: { secure: boolean },
): string {
  const parts = [
    `${AUTH_LAST_CODE_COOKIE}=${hashAuthCode(code)}`,
    "Path=/auth/callback",
    `Max-Age=${AUTH_LAST_CODE_COOKIE_MAX_AGE}`,
    "SameSite=Lax",
    "HttpOnly",
  ];
  if (options.secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}
