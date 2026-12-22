import AuthButton from "@/components/AuthButton";
import { NavLinks } from "@/components/NavLinks";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Wordmark } from "@/components/Wordmark";

export function AppNav() {
  return (
    <nav className="flex w-full justify-center border-b border-rule">
      <div className="flex w-full max-w-2xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 text-sm">
        <div className="flex min-w-0 items-center gap-5">
          <Wordmark />
          <NavLinks />
        </div>
        <div className="flex min-w-0 items-center gap-1">
          <ThemeToggle />
          <AuthButton />
        </div>
      </div>
    </nav>
  );
}
