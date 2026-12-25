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

  if (error) {
    return redirectAndClearNextCookie(
      loginRedirectUrl(requestUrl.origin, {
        error: loginOAuthErrorCode(error) ?? "oauth_failed",
        nextPath,
      }),
      requestUrl,
    );
  }

  const code = requestUrl.searchParams.get("code");
  if (!code) {
    if (await hasSignedInUser(supabase)) {
      return redirectAndClearNextCookie(
        new URL(postAuthRedirectPath(nextPath), requestUrl.origin),
        requestUrl,
      );
    }

    return redirectAndClearNextCookie(
      loginRedirectUrl(requestUrl.origin, {
        error: "oauth_failed",
        nextPath,
      }),
      requestUrl,
    );
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    if (await hasSignedInUser(supabase)) {
      return redirectAndClearNextCookie(
        new URL(postAuthRedirectPath(nextPath), requestUrl.origin),
        requestUrl,
      );
    }

    return redirectAndClearNextCookie(
      loginRedirectUrl(requestUrl.origin, {
        error: "oauth_failed",
        nextPath,
      }),
      requestUrl,
    );
  }

  return redirectAndClearNextCookie(
    new URL(postAuthRedirectPath(nextPath), requestUrl.origin),
    requestUrl,
  );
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

function redirectAndClearNextCookie(url: string | URL, requestUrl: URL) {
  const response = NextResponse.redirect(url);
  response.headers.append(
    "Set-Cookie",
    clearAuthNextCookie({ secure: requestUrl.protocol === "https:" }),
  );
  return response;
}
