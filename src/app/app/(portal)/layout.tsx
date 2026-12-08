import { AppShell } from "@/components/layout/app-shell";
import { requireStudent } from "@/lib/auth/session";

const NAV = [
  { href: "/app", label: "Home", exact: true },
  { href: "/app/team", label: "My team" },
  { href: "/app/mentors", label: "Mentors" },
  { href: "/app/learn", label: "Learn" },
  { href: "/app/showcase", label: "Showcase" },
  { href: "/app/portfolio", label: "Portfolio" },
];

export default async function StudentLayout({ children }: LayoutProps<"/app">) {
  const viewer = await requireStudent();
  return (
    <AppShell viewer={viewer} nav={NAV} homeHref="/app">
      {children}
    </AppShell>
  );
}
