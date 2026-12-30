import Link from "next/link";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ActionButton, ActionLink } from "./action";
import s from "./public.module.css";

const LINKS = [
  { href: "/innovation-tank", label: "Innovation Tank" },
  { href: "/projects", label: "Projects" },
  { href: "/showcase", label: "Showcase" },
  { href: "/about", label: "About us" },
];

/**
 * The public pages' top bar: a floating glass island with the wordmark on
 * the left, text links, the outlined mentor link and the one lime "Join"
 * block on the right. Below 1024px the links move into a menu.
 */
export function SiteHeader() {
  return (
    <header className="chrome sticky top-3 z-30 mx-3 mt-3 sm:mx-6">
      <div className="glass-island mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full py-2 ps-5 pe-2">
        <Link href="/" aria-label="Propel home" className="shrink-0 rounded-control">
          <Logo />
        </Link>
        <div className="flex items-center gap-2 lg:gap-5">
          <nav aria-label="Site" className="hidden items-center gap-5 lg:flex">
            {LINKS.map((l) => (
              <ActionLink key={l.href} href={l.href}>
                {l.label}
              </ActionLink>
            ))}
            <ActionLink href="/login">Log in</ActionLink>
          </nav>
          <ActionLink href="/mentor/apply" className={`${s.mentorLink} hidden sm:inline-flex`}>
            Become a mentor
          </ActionLink>
          <ActionButton href="/signup">Join</ActionButton>
          <button
            type="button"
            popoverTarget="site-menu"
            aria-label="Menu"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-graphite hover:bg-white/10 lg:hidden"
          >
            <Menu aria-hidden className="size-5" />
          </button>
        </div>
      </div>
      <nav id="site-menu" popover="auto" aria-label="Menu" className={s.menu}>
        {LINKS.map((l) => (
          <ActionLink key={l.href} href={l.href}>
            {l.label}
          </ActionLink>
        ))}
        <ActionLink href="/login">Log in</ActionLink>
        <ActionLink href="/mentor/apply" className={`${s.mentorLink} mt-2`}>
          Become a mentor
        </ActionLink>
      </nav>
    </header>
  );
}
