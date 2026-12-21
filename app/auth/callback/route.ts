import { safeNextPath } from "@/lib/safe-next-path";
import { createClient } from "@/utils/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  // The `/auth/callback` route exchanges an auth code for the user's session.
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  const nextPath = safeNextPath(requestUrl.searchParams.get("next")) ?? "/";
  return NextResponse.redirect(new URL(nextPath, requestUrl.origin));
}
