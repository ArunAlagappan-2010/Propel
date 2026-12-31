import { LocalTime } from "@/components/local-time";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/auth/session";
import { markNotificationsReadAction } from "@/lib/actions/student";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Notifications — Propel", robots: NOT_IN_SEARCH };

const TEXT: Record<string, string> = {
  milestone_submitted: "A team submitted a milestone for review",
  milestone_approved: "Your mentor approved a milestone",
  milestone_changes_requested: "Your mentor asked for changes on a milestone",
  question_answered: "A mentor answered your team's question",
  project_complete: "Your project is complete. Your certificate is ready",
  cohort_joined: "Enrolment is open and you're in the next cohort",
  team_ready: "Your team is ready. Say hello",
};

export default async function NotificationsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const home = viewer.role === "admin" ? "/admin" : viewer.role === "mentor" ? "/mentor" : "/app";
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, link, created_at, read_at")
    .eq("user_id", viewer.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const unread = (data ?? []).some((n) => !n.read_at);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link href={home} aria-label="Back to Propel">
        <Logo />
      </Link>
      <div className="mt-8 mb-6 flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-ink">Notifications</h1>
        {unread && (
          <form action={markNotificationsReadAction}>
            <Button type="submit" variant="outline" size="sm">Mark all read</Button>
          </form>
        )}
      </div>
      <ul className="divide-y divide-rule rounded-panel border border-rule bg-sheet">
        {(data ?? []).map((n) => (
          <li key={n.id}>
            <Link href={n.link ?? home} className="flex items-start gap-3 px-4 py-3 hover:bg-smudge/50">
              <span aria-hidden className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? "bg-rule" : "bg-highlighter"}`} />
              <span>
                <span className="block text-sm text-ink">{TEXT[n.type] ?? n.type.replaceAll("_", " ")}</span>
                <span className="text-pencil text-xs"><LocalTime at={n.created_at} /></span>
                {!n.read_at && <span className="sr-only"> (unread)</span>}
              </span>
            </Link>
          </li>
        ))}
        {!data?.length && <li className="text-pencil p-4 text-sm">You&apos;re all caught up.</li>}
      </ul>
    </div>
  );
}
