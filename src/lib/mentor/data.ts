import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "@/lib/auth/session";

/** Teams this mentor (or interim admin) is assigned to. */
export async function getMentorTeams(viewer: Viewer) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_mentors")
    .select("team_id, is_interim_admin, teams(id, name, checkin_day_time, cohorts(name, status))")
    .eq("mentor_id", viewer.id);
  return (data ?? []).flatMap((r) => (r.teams ? [{ ...r.teams, interim: r.is_interim_admin }] : []));
}

/**
 * Every project a mentor has guided, current and past: one per team they're
 * on, with the question, cohort, milestone progress and public page (if any).
 */
export async function getMentorProjects(viewer: Viewer) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_mentors")
    .select(
      "is_interim_admin, teams(id, name, checkin_day_time, cohorts(name, status, starts_on), projects(id, question, summary, status, milestones(status), project_pages(slug, published)))",
    )
    .eq("mentor_id", viewer.id);
  return (data ?? [])
    .flatMap((r) => {
      const team = r.teams;
      if (!team) return [];
      const project = team.projects;
      const milestones = project?.milestones ?? [];
      const page = project?.project_pages;
      return [
        {
          teamId: team.id,
          teamName: team.name,
          checkin: team.checkin_day_time,
          interim: r.is_interim_admin,
          cohort: team.cohorts?.name ?? null,
          cohortStatus: team.cohorts?.status ?? null,
          startsOn: team.cohorts?.starts_on ?? null,
          question: project?.question ?? null,
          summary: project?.summary ?? null,
          status: project?.status ?? "planning",
          approved: milestones.filter((m) => m.status === "approved").length,
          total: milestones.length,
          publicSlug: page?.published ? page.slug : null,
        },
      ];
    })
    .sort((a, b) => (b.startsOn ?? "").localeCompare(a.startsOn ?? ""));
}

export type MentorProject = Awaited<ReturnType<typeof getMentorProjects>>[number];

export const ESCALATE_AFTER_MS = 12 * 60 * 60 * 1000;

/**
 * Questions a mentor should see (ARCHITECTURE.md §11): their own teams'
 * questions straight away; any other open question once it's waited 12 hours
 * (escalation to subject mentors).
 */
export async function getMentorQuestions(teamIds: string[], status: "open" | "answered") {
  const supabase = await createClient();
  const { data } = await supabase
    .from("questions")
    .select("id, team_id, student_id, subject, body, status, created_at, teams(name)")
    .eq("status", status)
    .order("created_at", { ascending: status === "open" })
    .limit(100);
  const now = Date.now();
  return (data ?? []).filter(
    (q) =>
      status === "answered" ||
      teamIds.includes(q.team_id) ||
      now - new Date(q.created_at).getTime() > ESCALATE_AFTER_MS,
  );
}
