export const MIN_PASSWORD_LENGTH = 6;

export type AuthIntent = "signin" | "signup";

export type AuthFormState =
  | { status: "idle"; attempt?: number }
  | {
      status: "error";
      intent: AuthIntent;
      message: string;
      email: string;
      password: string;
      attempt: number;
    }
  | {
      status: "success";
      intent: "signup";
      message: string;
      email: string;
      attempt: number;
    };

export const AUTH_FORM_IDLE: AuthFormState = { status: "idle", attempt: 0 };

export function nextAuthAttempt(prevState: AuthFormState): number {
  return (prevState.attempt ?? 0) + 1;
}

export type AuthErrorLike = {
  message?: string | null;
  status?: number | null;
  code?: string | null;
  name?: string | null;
};

export type SignUpUserLike = {
  identities?: unknown[] | null;
} | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseAuthIntent(value: FormDataEntryValue | null): AuthIntent {
  return value === "signup" ? "signup" : "signin";
}

export function readFormString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : "";
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}

export function validateAuthFields(
  email: string,
  password: string,
  intent: AuthIntent,
): string | null {
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    return "Enter your email address.";
  }
  if (!isValidEmail(trimmedEmail)) {
    return "Enter a valid email address.";
  }
  if (!password) {
    return "Enter your password.";
  }
  if (intent === "signup" && password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  return null;
}

export function mapAuthError(
  error: AuthErrorLike | null | undefined,
  intent: AuthIntent,
): string {
  if (!error) {
    return unexpectedAuthMessage();
  }

  const message = (error.message ?? "").toLowerCase();
  const code = (error.code ?? "").toLowerCase();
  const name = (error.name ?? "").toLowerCase();
  const status = error.status ?? 0;

  if (
    status === 429 ||
    code.includes("rate_limit") ||
    message.includes("rate limit") ||
    message.includes("too many requests") ||
    message.includes("email rate limit")
  ) {
    if (
      code.includes("email") ||
      message.includes("email") ||
      message.includes("sending")
    ) {
      return "Could not send the confirmation email. Wait a few minutes and try again.";
    }
    return "Too many attempts. Wait a moment and try again.";
  }

  if (
    code === "invalid_credentials" ||
    message.includes("invalid login credentials") ||
    message.includes("invalid credentials")
  ) {
    return "Email or password is incorrect.";
  }

  if (
    code === "email_not_confirmed" ||
    message.includes("email not confirmed")
  ) {
    return "Confirm your email before signing in. Check your inbox for the link.";
  }

  if (
    code === "user_already_exists" ||
    message.includes("already registered") ||
    message.includes("already been registered") ||
    message.includes("user already exists")
  ) {
    return "An account with this email already exists. Try signing in.";
  }

  if (
    name === "authweakpassworderror" ||
    code === "weak_password" ||
    message.includes("password should be") ||
    message.includes("password is known") ||
    message.includes("weak password") ||
    message.includes("password must")
  ) {
    return passwordRequirementMessage(error.message);
  }

  if (
    message.includes("unable to validate email") ||
    message.includes("invalid email") ||
    code === "validation_failed"
  ) {
    return "Enter a valid email address.";
  }

  if (intent === "signup" && message.includes("signup is disabled")) {
    return "New accounts cannot be created right now.";
  }

  return unexpectedAuthMessage();
}

export function interpretSignUpResult({
  email,
  session,
  user,
}: {
  email: string;
  session: unknown;
  user: SignUpUserLike;
}):
  | { kind: "session" }
  | { kind: "confirm"; message: string }
  | { kind: "existing"; message: string } {
  if (session) {
    return { kind: "session" };
  }

  if (isObfuscatedExistingUser(user)) {
    return {
      kind: "existing",
      message: existingAccountGuidance(email),
    };
  }

  return {
    kind: "confirm",
    message: signUpConfirmationMessage(email),
  };
}

export function isObfuscatedExistingUser(user: SignUpUserLike): boolean {
  return Boolean(user) && Array.isArray(user?.identities) && user.identities.length === 0;
}

export function signUpConfirmationMessage(email: string): string {
  return `Check ${email} for a confirmation link to finish creating your account.`;
}

export function existingAccountGuidance(email: string): string {
  return `This email may already have an account. Try signing in, or check ${email} if you still need to confirm it.`;
}

export function pendingSubmitLabel(intent: AuthIntent): string {
  return intent === "signup" ? "Creating account…" : "Signing in…";
}

export function idleSubmitLabel(intent: AuthIntent): string {
  return intent === "signup" ? "Create account →" : "Sign in →";
}

export function preservedLoginFields({
  email,
  password,
  outcome,
}: {
  email: string;
  password: string;
  outcome: "error" | "success";
}): { email: string; password: string } {
  if (outcome === "success") {
    return { email: email.trim(), password: "" };
  }

  return { email, password };
}

export function passwordAfterSignupSuccessEdit(
  clearedPassword: string,
  typedPassword: string,
): string {
  return typedPassword.length > 0 ? typedPassword : clearedPassword;
}

export type SignupSuccessUi = {
  handledAttempt: number | null;
  dismissedAttempt: number | null;
  email: string;
  password: string;
};

export function applySignupSuccess(
  ui: SignupSuccessUi,
  state: Extract<AuthFormState, { status: "success" }>,
): SignupSuccessUi & { showBanner: boolean } {
  if (ui.handledAttempt === state.attempt) {
    return {
      ...ui,
      showBanner: ui.dismissedAttempt !== state.attempt,
    };
  }

  const next = preservedLoginFields({
    email: state.email,
    password: ui.password,
    outcome: "success",
  });

  return {
    handledAttempt: state.attempt,
    dismissedAttempt: null,
    email: next.email,
    password: next.password,
    showBanner: true,
  };
}

function passwordRequirementMessage(rawMessage: string | null | undefined): string {
  const message = rawMessage?.trim();
  if (message && /password/i.test(message) && message.length <= 160) {
    return message.endsWith(".") ? message : `${message}.`;
  }
  return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
}

function unexpectedAuthMessage(): string {
  return "Something went wrong. Please try again.";
}
