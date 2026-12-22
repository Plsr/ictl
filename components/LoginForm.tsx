"use client";

import { authenticate } from "@/app/login/actions";
import {
  AUTH_FORM_IDLE,
  idleSubmitLabel,
  pendingSubmitLabel,
  type AuthIntent,
} from "@/lib/auth-feedback";
import { useActionState, useState } from "react";

export function LoginForm({ nextPath }: { nextPath: string | null }) {
  const [intent, setIntent] = useState<AuthIntent>("signin");
  const [state, formAction, pending] = useActionState(authenticate, AUTH_FORM_IDLE);
  const showingSuccess = state.status === "success" && intent === "signup";
  const showingError = state.status === "error" && state.intent === intent;

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex items-baseline gap-5 border-b border-rule pb-3">
        <ModeButton
          active={intent === "signin"}
          disabled={pending}
          onClick={() => setIntent("signin")}
        >
          Sign in
        </ModeButton>
        <ModeButton
          active={intent === "signup"}
          disabled={pending}
          onClick={() => setIntent("signup")}
        >
          Create account
        </ModeButton>
      </div>

      <form
        action={formAction}
        className="flex flex-col gap-5"
        aria-busy={pending}
        noValidate
      >
        <input type="hidden" name="intent" value={intent} />
        {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

        <div className="flex flex-col gap-2">
          <label className="text-sm text-muted" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            required
            disabled={pending}
            className="w-full border-0 border-b border-rule bg-transparent px-0 py-2 text-base text-foreground outline-none placeholder:text-muted/70 focus:border-foreground"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm text-muted" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={intent === "signup" ? "new-password" : "current-password"}
            placeholder="••••••••"
            required
            minLength={intent === "signup" ? 6 : undefined}
            disabled={pending}
            className="w-full border-0 border-b border-rule bg-transparent px-0 py-2 text-base text-foreground outline-none placeholder:text-muted/70 focus:border-foreground"
          />
          {intent === "signup" ? (
            <p className="text-[11px] tracking-[0.08em] uppercase text-muted">
              At least 6 characters
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="self-start text-base text-accent underline-offset-4 hover:underline disabled:opacity-60"
        >
          {pending ? pendingSubmitLabel(intent) : idleSubmitLabel(intent)}
        </button>

        {showingError ? (
          <p className="text-sm leading-6 text-accent" role="alert">
            {state.message}
          </p>
        ) : null}
        {showingSuccess ? (
          <p className="border-t border-rule pt-4 text-sm leading-6 text-foreground" role="status">
            {state.message}
          </p>
        ) : null}
      </form>
    </div>
  );
}

function ModeButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={[
        "font-serif text-lg underline-offset-4 disabled:opacity-60",
        active ? "text-foreground underline" : "text-muted hover:text-foreground hover:underline",
      ].join(" ")}
    >
      {children}
    </button>
  );
}
