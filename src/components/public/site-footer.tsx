import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { QuietLink } from "./action";
import { SessionLink } from "./session-link";
import s from "./public.module.css";

/**
 * Ends every public page quietly: the mark and one line on what Propel is,
 * the sitemap, and the year. No closing slogan; the hero already said it.
 */
export function SiteFooter() {
  return (
    <footer className="chrome mt-32 border-t border-rule">
      <div className="flex w-full flex-col gap-10 px-4 pt-12 pb-10 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-4">
          <Link href="/" aria-label="Propel home" className="w-fit rounded-control">
            <Logo />
          </Link>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 sm:flex sm:flex-wrap sm:gap-x-8">
          <QuietLink href="/innovation-tank">Innovation Tank</QuietLink>
          <QuietLink href="/projects">Projects</QuietLink>
          <QuietLink href="/showcase">Showcase</QuietLink>
          <QuietLink href="/about">About us</QuietLink>
          <QuietLink href="/mentor/apply">Become a mentor</QuietLink>
          <SessionLink quiet />
        </nav>
      </div>
      <p className={`${s.meta} px-4 pb-10 sm:px-6`}>© Propel {new Date().getFullYear()}</p>
    </footer>
  );
}
