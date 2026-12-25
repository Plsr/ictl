"use client";

import {
  loginOAuthErrorMessage,
  oauthCallbackUrl,
  OAUTH_FAILED_MESSAGE,
  serializeAuthNextCookie,
} from "@/lib/auth-feedback";
import { createClient } from "@/utils/supabase/client";
import { useEffect, useRef, useState } from "react";

export function LoginForm({
  nextPath,
  error,
}: {
  nextPath: string | null;
  error?: string | null;
}) {
  const [pending, setPending] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [dismissedUrlError, setDismissedUrlError] = useState(false);
  const inFlightRef = useRef(false);
  const urlError = dismissedUrlError ? null : loginOAuthErrorMessage(error);
  const message = clientError ?? urlError;

  useEffect(() => {
    const resetPendingState = () => {
      inFlightRef.current = false;
      setPending(false);
    };

    window.addEventListener("pageshow", resetPendingState);
    return () => {
      window.removeEventListener("pageshow", resetPendingState);
    };
  }, []);

  const continueWithGitHub = async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setClientError(null);
    setDismissedUrlError(true);
    setPending(true);

    try {
      document.cookie = serializeAuthNextCookie(nextPath, {
        secure: window.location.protocol === "https:",
      });

      const supabase = createClient();
      const redirectTo = oauthCallbackUrl(window.location.origin);
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: { redirectTo },
      });

      if (oauthError) {
        inFlightRef.current = false;
        setPending(false);
        setClientError(OAUTH_FAILED_MESSAGE);
      }
    } catch {
      inFlightRef.current = false;
      setPending(false);
      setClientError(OAUTH_FAILED_MESSAGE);
    }
  };

  return (
    <div>
      {message ? (
        <p
          className="mb-4 border-l-2 border-accent bg-background/60 px-3 py-2 text-sm text-foreground"
          role="alert"
        >
          {message}
        </p>
      ) : null}

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={continueWithGitHub}
          disabled={pending}
          aria-busy={pending}
          className="flex w-full items-center justify-center gap-2.5 rounded-sm bg-foreground px-4 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          <GitHubMark />
          {pending ? "Redirecting to GitHub…" : "Continue with GitHub"}
        </button>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted">
        No password needed — your account is created automatically on first
        sign-in.
      </p>
    </div>
  );
}

function GitHubMark() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
      fill="currentColor"
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
