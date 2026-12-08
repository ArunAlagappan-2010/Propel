import { AppShell } from "@/components/layout/app-shell";
import { requireMentor } from "@/lib/auth/session";

const NAV = [
  { href: "/mentor", label: "Home", exact: true },
  { href: "/mentor/teams", label: "Projects" },
  { href: "/mentor/reviews", label: "Reviews" },
  { href: "/mentor/questions", label: "Questions" },
  { href: "/mentor/office-hours", label: "Office hours" },
];

export default async function MentorLayout({ children }: LayoutProps<"/mentor">) {
  const viewer = await requireMentor();
  return (
    <AppShell
      viewer={viewer}
      nav={NAV}
      homeHref="/mentor"
    >
      {children}
    </AppShell>
  );
}
