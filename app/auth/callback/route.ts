import {
  AUTH_LAST_CODE_COOKIE,
  authLastCodeMatches,
  serializeAuthLastCodeCookie,
} from "@/lib/auth-callback";
import {
  AUTH_NEXT_COOKIE,
  clearAuthNextCookie,
  loginOAuthErrorCode,
  loginRedirectUrl,
  postAuthRedirectPath,
  resolveAuthNextPath,
} from "@/lib/auth-feedback";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const cookieStore = await cookies();
  const nextPath = resolveAuthNextPath(
    cookieStore.get(AUTH_NEXT_COOKIE)?.value,
    requestUrl.searchParams.get("next"),
  );
  const error = requestUrl.searchParams.get("error");
  const supabase = await createClient();
  const secure = request.url.startsWith("https://");

  if (error) {
    return redirectAndClearNextCookie(
      loginRedirectUrl(requestUrl.origin, {
        error: loginOAuthErrorCode(error) ?? "oauth_failed",
        nextPath,
      }),
      secure,
    );
  }

  const code = requestUrl.searchParams.get("code");
  if (!code) {
    return redirectAndClearNextCookie(
      loginRedirectUrl(requestUrl.origin, {
        error: "oauth_failed",
        nextPath,
      }),
      secure,
    );
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    const lastCode = cookieStore.get(AUTH_LAST_CODE_COOKIE)?.value;
    if (authLastCodeMatches(lastCode, code) && (await hasSignedInUser(supabase))) {
      return redirectAndClearNextCookie(
        new URL(postAuthRedirectPath(nextPath), requestUrl.origin),
        secure,
      );
    }

    return redirectAndClearNextCookie(
      loginRedirectUrl(requestUrl.origin, {
        error: "oauth_failed",
        nextPath,
      }),
      secure,
    );
  }

  const response = redirectAndClearNextCookie(
    new URL(postAuthRedirectPath(nextPath), requestUrl.origin),
    secure,
  );
  response.headers.append(
    "Set-Cookie",
    serializeAuthLastCodeCookie(code, { secure }),
  );
  return response;
}

async function hasSignedInUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<boolean> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  return !userError && Boolean(user);
}

function redirectAndClearNextCookie(url: string | URL, secure: boolean) {
  const response = NextResponse.redirect(url);
  response.headers.append("Set-Cookie", clearAuthNextCookie({ secure }));
  return response;
}
