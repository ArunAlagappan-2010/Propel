import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireMentor } from "@/lib/auth/session";
import { getMentorTeams } from "@/lib/mentor/data";
import { PageHeader, EmptyState } from "@/components/layout/app-shell";

export const metadata: Metadata = { title: "Reviews — Propel" };

export default async function MentorReviewsPage() {
  const viewer = await requireMentor();
  const supabase = await createClient();
  const teams = await getMentorTeams(viewer);
  const { data: projects } = teams.length
    ? await supabase.from("projects").select("id, team_id, question").in("team_id", teams.map((t) => t.id))
    : { data: [] };
  const { data: waiting } = (projects ?? []).length
    ? await supabase
        .from("milestones")
        .select("id, title, position, due_on, project_id")
        .eq("status", "submitted")
        .in("project_id", (projects ?? []).map((p) => p.id))
        .order("due_on")
    : { data: [] };
  const project = new Map((projects ?? []).map((p) => [p.id, p]));
  const team = new Map(teams.map((t) => [t.id, t]));

  return (
    <div>
      <PageHeader title="Reviews" />
      <ul className="space-y-3">
        {(waiting ?? []).map((m) => {
          const p = project.get(m.project_id)!;
          const t = team.get(p.team_id);
          return (
            <li key={m.id}>
              <Link href={`/mentor/teams/${p.team_id}/milestones`} className="block rounded-panel border border-rule bg-sheet p-4 hover:border-pencil">
                <p className="text-pencil text-xs">{t?.name}</p>
                <p className="text-sm font-medium text-ink">{m.position}. {m.title}</p>
                {p.question && <p className="text-pencil mt-1 text-xs">{p.question}</p>}
              </Link>
            </li>
          );
        })}
      </ul>
      {!waiting?.length && <EmptyState>You&apos;re all caught up.</EmptyState>}
    </div>
  );
}
