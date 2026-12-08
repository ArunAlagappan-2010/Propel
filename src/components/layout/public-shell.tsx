import { Backdrop } from "@/components/public/backdrop";
import { SiteHeader } from "@/components/public/site-header";
import { SiteFooter } from "@/components/public/site-footer";
import s from "@/components/public/public.module.css";

/**
 * Every signed-out page: the live charcoal backdrop, the header and
 * footer, and a skip link straight to the content. Only the landing page
 * passes `hero`: its first screen gets the band of light at full strength.
 * Every other page keeps the band at its quiet ambient strength, so the
 * hero stays the one loud thing on the site and reading comes first.
 */
export function PublicShell({ children, hero = false }: { children: React.ReactNode; hero?: boolean }) {
  return (
    <div id="top" data-public className="relative isolate flex min-h-screen flex-col overflow-x-clip">
      <a href="#main" className={s.skip}>
        Skip to content
      </a>
      <Backdrop calm={!hero} />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
