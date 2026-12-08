import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ActionButton, ActionLink } from "./action";

/**
 * The public pages' top bar: a floating glass island with the wordmark on
 * the left, text links and the one lime "Join" block on the right. On phones
 * Projects and Showcase step aside (the footer's sitemap carries them) so
 * the row never overflows.
 */
export function SiteHeader() {
  return (
    <header className="chrome sticky top-3 z-30 mx-3 mt-3 sm:mx-6">
      <div className="glass-island mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full py-2 ps-5 pe-2">
      <Link href="/" aria-label="Propel home" className="shrink-0 rounded-control">
        <Logo />
      </Link>
      <nav aria-label="Site" className="flex items-center gap-3 sm:gap-5">
        <ActionLink href="/how-it-works">How it works</ActionLink>
        <ActionLink href="/projects" className="hidden sm:inline-flex">
          Projects
        </ActionLink>
        <ActionLink href="/showcase" className="hidden md:inline-flex">
          Showcase
        </ActionLink>
        <ActionLink href="/login">Log in</ActionLink>
        <ActionButton href="/signup">Join</ActionButton>
      </nav>
      </div>
    </header>
  );
}
