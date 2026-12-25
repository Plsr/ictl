import {
  loginOAuthErrorCode,
  loginRedirectUrl,
  postAuthRedirectPath,
} from "@/lib/auth-feedback";
import { safeNextPath } from "@/lib/safe-next-path";
import { createClient } from "@/utils/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const nextPath = safeNextPath(requestUrl.searchParams.get("next"));
  const error = requestUrl.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(
      loginRedirectUrl(requestUrl.origin, {
        error: loginOAuthErrorCode(error) ?? "oauth_failed",
        nextPath,
      }),
    );
  }

  const code = requestUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(
      loginRedirectUrl(requestUrl.origin, {
        error: "oauth_failed",
        nextPath,
      }),
    );
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return NextResponse.redirect(
      loginRedirectUrl(requestUrl.origin, {
        error: "oauth_failed",
        nextPath,
      }),
    );
  }

  return NextResponse.redirect(
    new URL(postAuthRedirectPath(nextPath), requestUrl.origin),
  );
}
