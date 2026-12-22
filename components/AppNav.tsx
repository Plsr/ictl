import AuthButton from "@/components/AuthButton";
import { NavLinks } from "@/components/NavLinks";
import { ThemeToggle } from "@/components/ThemeToggle";

export function AppNav() {
  return (
    <nav className="flex min-h-16 w-full justify-center border-b border-rule">
      <div className="flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-sm">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 font-display text-lg tracking-tight">ictl</span>
          <NavLinks />
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <ThemeToggle />
          <AuthButton />
        </div>
      </div>
    </nav>
  );
}
