import { LocalTime } from "@/components/local-time";
import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, getNames } from "@/lib/auth/session";
import { resolveReportAction } from "@/lib/actions/admin";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { requestNow } from "@/lib/time";

export const metadata: Metadata = { title: "Overview — Propel admin" };

/** Admin Overview: cohorts, health and alerts (ARCHITECTURE.md §3, A1). */
export default async function AdminOverview() {
  const viewer = await requireAdmin();
  const supabase = await createClient();
  const dayAgo = new Date(requestNow() - 86_400_000).toISOString();
  const twoWeeksAgo = new Date(requestNow() - 14 * 86_400_000).toISOString();

  const [cohorts, students, pendingMentors, pendingConsents, unanswered, reports, checkIns] = await Promise.all([
    supabase.from("cohorts").select("id, name, status").neq("status", "completed").order("starts_on"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
    supabase.from("mentor_profiles").select("user_id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("parental_consents").select("student_id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("questions").select("id, subject, created_at, teams(name)").eq("status", "open").lt("created_at", dayAgo),
    supabase.from("reports").select("id, target_type, target_id, reason, created_at, reporter_id").eq("status", "open").order("created_at"),
    supabase.from("check_ins").select("id, team_id, scheduled_at, teams(name)").gte("scheduled_at", twoWeeksAgo).lt("scheduled_at", new Date().toISOString()),
  ]);

  const ciIds = (checkIns.data ?? []).map((c) => c.id);
  const { data: updates } = ciIds.length
    ? await supabase.from("progress_updates").select("check_in_id, stuck").in("check_in_id", ciIds)
    : { data: [] };
  const teamAlerts = new Map<string, { name: string; notes: string[] }>();
  for (const c of checkIns.data ?? []) {
    const u = (updates ?? []).filter((x) => x.check_in_id === c.id);
    const notes: string[] = [];
    if (!u.length && new Date(c.scheduled_at).getTime() < requestNow() - 86_400_000) notes.push("missed a check-in");
    if (u.filter((x) => x.stuck).length >= 2) notes.push(`${u.filter((x) => x.stuck).length} members stuck`);
    if (notes.length) {
      const prev = teamAlerts.get(c.team_id) ?? { name: c.teams?.name ?? "Team", notes: [] };
      prev.notes.push(...notes);
      teamAlerts.set(c.team_id, prev);
    }
  }

  // Reported content, so the admin sees what was flagged without hunting.
  const reportRows = reports.data ?? [];
  const msgIds = reportRows.filter((r) => r.target_type === "chat_message").map((r) => r.target_id);
  const qIds = reportRows.filter((r) => r.target_type === "question").map((r) => r.target_id);
  const aIds = reportRows.filter((r) => r.target_type === "answer").map((r) => r.target_id);
  const [msgs, qs, as] = await Promise.all([
    msgIds.length ? supabase.from("chat_messages").select("id, body, team_id").in("id", msgIds) : { data: [] },
    qIds.length ? supabase.from("questions").select("id, body, team_id").in("id", qIds) : { data: [] },
    aIds.length ? supabase.from("answers").select("id, body").in("id", aIds) : { data: [] },
  ]);
  const bodyOf = new Map<string, { body: string; team_id?: string }>();
  for (const r of [...(msgs.data ?? []), ...(qs.data ?? []), ...(as.data ?? [])]) bodyOf.set(r.id, r);
  const names = await getNames(reportRows.map((r) => r.reporter_id));

  return (
    <div className="space-y-8">
      <PageHeader title="Overview" />

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Students" value={students.count ?? 0} href="/admin/students" />
        <Stat label="Mentor applications" value={pendingMentors.count ?? 0} href="/admin/mentors" />
        <Stat label="Consents pending" value={pendingConsents.count ?? 0} href="/admin/students" />
        <Stat label="Open reports" value={reportRows.length} href="#reports" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Cohorts">
          <ul className="space-y-2 text-sm">
            {(cohorts.data ?? []).map((c) => (
              <li key={c.id} className="flex justify-between">
                <Link href={`/admin/team-builder?cohort=${c.id}`} className="text-ink hover:underline">{c.name}</Link>
                <span className="text-pencil text-xs">{c.status.replace("_", " ")}</span>
              </li>
            ))}
            {!cohorts.data?.length && <EmptyState>No running cohorts.</EmptyState>}
          </ul>
        </Panel>
        <Panel title="Team alerts">
          <ul className="space-y-2 text-sm">
            {[...teamAlerts].map(([id, a]) => (
              <li key={id}>
                <Link href={`/admin/teams/${id}/check-ins`} className="text-ink hover:underline">{a.name}</Link>
                <span className="text-pencil">: {[...new Set(a.notes)].join(", ")}</span>
              </li>
            ))}
            {!teamAlerts.size && <EmptyState>Every team is checking in.</EmptyState>}
          </ul>
        </Panel>
        <Panel title="Unanswered for 24 hours">
          <ul className="space-y-2 text-sm">
            {(unanswered.data ?? []).map((q) => (
              <li key={q.id} className="text-graphite">
                {q.teams?.name}: {q.subject}
                <span className="text-pencil text-xs"> · <LocalTime at={q.created_at} /></span>
              </li>
            ))}
            {!unanswered.data?.length && <EmptyState>No question has waited a day.</EmptyState>}
          </ul>
        </Panel>
      </div>

      <section id="reports" aria-labelledby="reports-h">
        <h2 id="reports-h" className="font-display mb-3 text-base font-bold text-ink">Reports</h2>
        <ul className="space-y-8">
          {reportRows.map((r) => {
            const target = bodyOf.get(r.target_id);
            return (
              <li key={r.id} className="min-w-0">
                <p className="text-pencil text-xs">
                  {r.target_type.replace("_", " ")} reported by {names.get(r.reporter_id)?.name ?? "a user"} ·{" "}
                  <LocalTime at={r.created_at} />
                </p>
                <p className="mt-1 text-sm text-ink">{target?.body ?? "(deleted)"}</p>
                {r.reason && <p className="text-pencil mt-1 text-xs">Reason: {r.reason}</p>}
                <div className="mt-3 flex gap-2">
                  {target?.team_id && (
                    <Link href={`/admin/teams/${target.team_id}/chat`} className="text-sm text-highlighter hover:underline">
                      Open team
                    </Link>
                  )}
                  <form action={resolveReportAction.bind(null, r.id)}>
                    <Button type="submit" size="sm" variant="outline">Mark resolved</Button>
                  </form>
                </div>
              </li>
            );
          })}
          {!reportRows.length && <EmptyState>No open reports.</EmptyState>}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="rounded-panel border border-rule bg-sheet p-4 hover:border-pencil">
      <p className="text-pencil text-xs">{label}</p>
      <p className="font-display text-3xl font-bold text-ink">{value}</p>
    </Link>
  );
}
