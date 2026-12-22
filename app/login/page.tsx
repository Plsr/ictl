import { LoginForm } from "@/components/LoginForm";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Wordmark } from "@/components/Wordmark";
import { sanitizeNextPath } from "@/lib/safe-next-path";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const nextPath = sanitizeNextPath(next);

  return (
    <div className="flex w-full flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="absolute top-5 right-5">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md border border-rule bg-surface px-6 py-8 sm:px-8">
        <div className="mb-8 flex flex-col gap-3">
          <Wordmark />
          <p className="font-serif text-lg leading-7 text-muted">
            A calm place to save articles and read them later.
          </p>
        </div>
        <LoginForm nextPath={nextPath} />
      </div>
    </div>
  );
}
