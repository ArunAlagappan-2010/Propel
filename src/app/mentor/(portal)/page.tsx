import { LocalTime } from "@/components/local-time";
import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireMentor } from "@/lib/auth/session";
import { getMentorQuestions, getMentorTeams } from "@/lib/mentor/data";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";
import { requestNow } from "@/lib/time";

export const metadata: Metadata = { title: "Mentor home — Propel" };

/** Mentor Home: what needs you this week (ARCHITECTURE.md §3, M1). */
export default async function MentorHome() {
  const viewer = await requireMentor();
  const supabase = await createClient();
  const teams = await getMentorTeams(viewer);
  const teamIds = teams.map((t) => t.id);

  const { data: projects } = teamIds.length
    ? await supabase.from("projects").select("id, team_id").in("team_id", teamIds)
    : { data: [] };
  const { data: waiting } = (projects ?? []).length
    ? await supabase
        .from("milestones")
        .select("id, title, project_id")
        .eq("status", "submitted")
        .in(
          "project_id",
          (projects ?? []).map((p) => p.id),
        )
    : { data: [] };
  const questions = await getMentorQuestions(teamIds, "open");

  const twoWeeksAgo = new Date(requestNow() - 14 * 86_400_000).toISOString();
  const { data: checkIns } = teamIds.length
    ? await supabase
        .from("check_ins")
        .select("id, team_id, scheduled_at")
        .in("team_id", teamIds)
        .gte("scheduled_at", twoWeeksAgo)
    : { data: [] };
  const { data: updates } = (checkIns ?? []).length
    ? await supabase
        .from("progress_updates")
        .select("check_in_id, stuck")
        .in(
          "check_in_id",
          (checkIns ?? []).map((c) => c.id),
        )
    : { data: [] };

  const now = requestNow();
  const alerts = teams.flatMap((t) => {
    const cis = (checkIns ?? []).filter((c) => c.team_id === t.id);
    const ciIds = new Set(cis.map((c) => c.id));
    const stuck = (updates ?? []).filter((u) => ciIds.has(u.check_in_id) && u.stuck).length;
    const missed = cis.some(
      (c) =>
        new Date(c.scheduled_at).getTime() < now - 86_400_000 &&
        !(updates ?? []).some((u) => u.check_in_id === c.id),
    );
    const out: { team: string; id: string; text: string }[] = [];
    if (stuck >= 2) out.push({ team: t.name, id: t.id, text: `${stuck} members said they're stuck` });
    if (missed) out.push({ team: t.name, id: t.id, text: "Missed a check-in (no updates posted)" });
    return out;
  });

  const upcoming = (checkIns ?? [])
    .filter((c) => new Date(c.scheduled_at).getTime() > now)
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
    .slice(0, 5);
  const teamName = new Map(teams.map((t) => [t.id, t.name]));
  const projectTeam = new Map((projects ?? []).map((p) => [p.id, p.team_id]));

  return (
    <div className="space-y-8">
      <PageHeader title="This week" />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Milestones to review" value={waiting?.length ?? 0} href="/mentor/reviews" />
        <Stat label="Open questions" value={questions.length} href="/mentor/questions" />
        <Stat label="Teams" value={teams.length} href="/mentor/teams" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Alerts">
          <ul className="space-y-2 text-sm">
            {alerts.map((a, i) => (
              <li key={i}>
                <Link href={`/mentor/teams/${a.id}/check-ins`} className="text-ink hover:underline">
                  {a.team}
                </Link>
                <span className="text-pencil">: {a.text}</span>
              </li>
            ))}
            {!alerts.length && <EmptyState>No teams need extra help right now.</EmptyState>}
          </ul>
        </Panel>
        <Panel title="Waiting for review">
          <ul className="space-y-2 text-sm">
            {(waiting ?? []).map((m) => {
              const tId = projectTeam.get(m.project_id)!;
              return (
                <li key={m.id}>
                  <Link href={`/mentor/teams/${tId}/milestones`} className="text-ink hover:underline">
                    {teamName.get(tId)}: {m.title}
                  </Link>
                </li>
              );
            })}
            {!waiting?.length && <EmptyState>Nothing waiting.</EmptyState>}
          </ul>
        </Panel>
        <Panel title="Upcoming check-ins">
          <ul className="space-y-2 text-sm">
            {upcoming.map((c) => (
              <li key={c.id} className="text-graphite">
                {teamName.get(c.team_id)} ·{" "}
                <LocalTime at={c.scheduled_at} options={{ weekday: "short", hour: "numeric", minute: "2-digit" }} />
              </li>
            ))}
            {!upcoming.length && <EmptyState>None scheduled.</EmptyState>}
          </ul>
        </Panel>
      </div>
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
