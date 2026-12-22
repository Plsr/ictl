import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

export default async function AuthButton() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const signOut = async () => {
    "use server";

    const supabase = await createClient();
    await supabase.auth.signOut();
    return redirect("/login");
  };

  return user ? (
    <form action={signOut} className="shrink-0">
      <button
        type="submit"
        className="inline-flex min-h-11 items-center bg-transparent px-2 py-1.5 text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
      >
        Sign out
      </button>
    </form>
  ) : (
    <Link
      href="/login"
      className="inline-flex min-h-11 items-center px-2 py-1.5 text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
    >
      Sign in
    </Link>
  );
}
