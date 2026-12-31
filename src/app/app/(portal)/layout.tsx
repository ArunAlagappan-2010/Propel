import { AppShell } from "@/components/layout/app-shell";
import { requireStudentHome } from "@/lib/auth/session";

const NAV = [
  { href: "/app", label: "Home", exact: true },
  { href: "/app/team", label: "My team" },
  { href: "/app/projects", label: "My projects" },
  { href: "/app/mentors", label: "Mentors" },
  { href: "/app/learn", label: "Learn" },
  { href: "/app/showcase", label: "Showcase" },
  { href: "/app/portfolio", label: "Portfolio" },
];

export default async function StudentLayout({ children }: LayoutProps<"/app">) {
  const viewer = await requireStudentHome();
  // Until the account is active, Home is the only page open to them.
  const nav = viewer.status === "active" ? NAV : NAV.slice(0, 1);
  return (
    <AppShell viewer={viewer} nav={nav} homeHref="/app">
      {children}
    </AppShell>
  );
}
