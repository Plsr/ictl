import Link from "next/link";

export function Wordmark({
  href = "/",
  className = "",
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`font-display text-[1.7rem] italic leading-none tracking-tight text-foreground ${className}`.trim()}
    >
      ictl<span className="text-accent">.</span>
    </Link>
  );
}
