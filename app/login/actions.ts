"use server";

import {
  interpretSignUpResult,
  mapAuthError,
  nextAuthAttempt,
  parseAuthIntent,
  readFormString,
  validateAuthFields,
  type AuthFormState,
} from "@/lib/auth-feedback";
import { sanitizeNextPath } from "@/lib/safe-next-path";
import { createClient } from "@/utils/supabase/server";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";

export async function authenticate(
  prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const attempt = nextAuthAttempt(prevState);
  const intent = parseAuthIntent(formData.get("intent"));
  const email = readFormString(formData.get("email")).trim();
  const password = readFormString(formData.get("password"));
  const destination =
    sanitizeNextPath(readFormString(formData.get("next")) || null) ?? "/";

  const validationError = validateAuthFields(email, password, intent);
  if (validationError) {
    return {
      status: "error",
      intent,
      message: validationError,
      email,
      password,
      attempt,
    };
  }

  try {
    const supabase = await createClient();

    if (intent === "signin") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return {
          status: "error",
          intent,
          message: mapAuthError(error, intent),
          email,
          password,
          attempt,
        };
      }

      redirect(destination);
    }

    const origin = (await headers()).get("origin");
    let emailRedirectTo = origin ? `${origin}/auth/callback` : undefined;
    if (origin && destination !== "/") {
      const callback = new URL("/auth/callback", origin);
      callback.searchParams.set("next", destination);
      emailRedirectTo = callback.toString();
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: emailRedirectTo ? { emailRedirectTo } : undefined,
    });

    if (error) {
      return {
        status: "error",
        intent,
        message: mapAuthError(error, intent),
        email,
        password,
        attempt,
      };
    }

    const outcome = interpretSignUpResult({
      email,
      session: data.session,
      user: data.user,
    });

    if (outcome.kind === "session") {
      redirect(destination);
    }

    if (outcome.kind === "existing") {
      return {
        status: "error",
        intent,
        message: outcome.message,
        email,
        password,
        attempt,
      };
    }

    return {
      status: "success",
      intent: "signup",
      message: outcome.message,
      email,
      attempt,
    };
  } catch (error) {
    unstable_rethrow(error);
    return {
      status: "error",
      intent,
      message: mapAuthError(
        error instanceof Error ? { message: error.message, name: error.name } : null,
        intent,
      ),
      email,
      password,
      attempt,
    };
  }
}
