import { cn } from "@/lib/utils";

/** The Propel wordmark: the name set in the display face. No symbol. */
export function Logo({
  className,
  wordmarkClassName = "text-lg",
}: {
  className?: string;
  wordmarkClassName?: string;
}) {
  return (
    <span
      className={cn("font-display font-bold tracking-tight text-ink", wordmarkClassName, className)}
    >
      Propel
    </span>
  );
}
