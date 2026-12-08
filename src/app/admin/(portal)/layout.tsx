import { AppShell } from "@/components/layout/app-shell";
import { requireAdmin } from "@/lib/auth/session";

const NAV = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/cohorts", label: "Cohorts" },
  { href: "/admin/team-builder", label: "Team builder" },
  { href: "/admin/students", label: "Students" },
  { href: "/admin/mentors", label: "Mentors" },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/showcases", label: "Showcases" },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const viewer = await requireAdmin();
  return (
    <AppShell viewer={viewer} nav={NAV} homeHref="/admin">
      {children}
    </AppShell>
  );
}
