import Link from "next/link";
import { Backdrop } from "@/components/public/backdrop";
import { Bell, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/server";
import { logOutAction } from "@/app/(auth)/actions";
import type { Viewer } from "@/lib/auth/session";
import { NavLinks, type NavItem } from "./nav-links";

/**
 * The frame every signed-in portal shares: one floating glass top bar with
 * the wordmark, the
 * nav (its own scrolling row below lg), notifications and log out. No side
 * bar. Student, mentor and admin differ only in `nav`.
 */
export async function AppShell({
  viewer,
  nav,
  homeHref,
  children,
}: {
  viewer: Viewer;
  nav: NavItem[];
  homeHref: string;
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", viewer.id)
    .is("read_at", null);
  const unread = count ?? 0;

  return (
    <div className="relative isolate flex min-h-dvh w-full flex-col">
      {/* The same stream of purple light as the public site, held at its quiet strength. */}
      <Backdrop calm />
      <header className="sticky top-0 z-20 isolate px-3 pt-3 md:px-6">
        <div aria-hidden className="top-blur" />
        <div className="glass-island mx-auto w-full max-w-5xl rounded-panel lg:rounded-full">
          <div className="flex h-14 items-center gap-6 ps-5 pe-2">
            <Link href={homeHref} className="shrink-0 rounded-control" aria-label="Propel home">
              <Logo wordmarkClassName="text-base" />
            </Link>
            <div className="hidden min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] lg:block">
              <NavLinks items={nav} />
            </div>
            <div className="ms-auto flex shrink-0 items-center gap-1">
              <Link
                href="/notifications"
                className="relative inline-flex size-9 items-center justify-center rounded-full text-graphite hover:bg-white/10"
                aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
              >
                <Bell className="size-4" aria-hidden />
                {unread > 0 && (
                  <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-highlighter" />
                )}
              </Link>
              <form action={logOutAction}>
                <button
                  type="submit"
                  className="inline-flex size-9 items-center justify-center rounded-full text-graphite hover:bg-white/10"
                  aria-label="Log out"
                >
                  <LogOut className="size-4" aria-hidden />
                </button>
              </form>
            </div>
          </div>
          <div className="overflow-x-auto px-2 pb-2 [scrollbar-width:none] lg:hidden">
            <NavLinks items={nav} />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 md:px-8 md:py-14">
        {children}
      </main>
    </div>
  );
}

/** Page heading used across every portal page: the title, an optional
 *  one-line note when it carries state the title can't, and one action. */
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
        {description && <p className="text-pencil mt-1 max-w-2xl text-sm">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** A titled group. Space does the grouping; no box, border or fill. */
export function Panel({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-4 ${className ?? ""}`}>
      {title && <h2 className="font-display text-base font-bold text-ink">{title}</h2>}
      {children}
    </section>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="text-pencil text-sm">{children}</p>;
}
