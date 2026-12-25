import { LoginForm } from "@/components/LoginForm";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Wordmark } from "@/components/Wordmark";
import { sanitizeNextPath } from "@/lib/safe-next-path";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const nextPath = sanitizeNextPath(next);

  return (
    <div className="flex w-full flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="absolute top-5 right-5">
        <ThemeToggle />
      </div>
      <div className="max-w-sm w-full border border-rule bg-surface px-7 py-9 sm:px-9">
        <Wordmark />
        <p className="mt-2 font-serif text-base text-muted">
          A calm place to save articles and read them later.
        </p>
        <hr className="my-6 border-0 border-t border-rule" />
        <LoginForm nextPath={nextPath} error={error} />
      </div>
    </div>
  );
}
