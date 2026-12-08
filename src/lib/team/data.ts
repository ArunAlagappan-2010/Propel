import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getNames } from "@/lib/auth/session";
import type { Database } from "@/lib/supabase/types";

export type TeamRole = Database["public"]["Enums"]["team_role"];
export type MilestoneStatus = Database["public"]["Enums"]["milestone_status"];

export const ROLE_LABEL: Record<TeamRole, string> = {
  lead_researcher: "Lead researcher",
  writer: "Writer",
  builder: "Builder",
  presenter: "Presenter",
};

export const MILESTONE_LABEL: Record<MilestoneStatus, string> = {
  locked: "Locked",
  open: "Open",
  submitted: "Waiting for review",
  changes_requested: "Changes requested",
  approved: "Approved",
};

/** The student's current team (most recent cohort first), or null. */
export async function getMyTeamId(studentId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_members")
    .select("team_id, teams!inner(cohort_id, cohorts!inner(starts_on))")
    .eq("student_id", studentId);
  if (!data?.length) return null;
  const sorted = [...data].sort((a, b) =>
    (b.teams?.cohorts?.starts_on ?? "").localeCompare(a.teams?.cohorts?.starts_on ?? ""),
  );
  return sorted[0].team_id;
}

/** Everything the team header and tabs share. RLS decides who can see it. */
export async function getTeamContext(teamId: string) {
  const supabase = await createClient();
  const [{ data: team }, { data: members }, { data: mentors }, { data: project }] =
    await Promise.all([
      supabase
        .from("teams")
        .select("id, name, checkin_day_time, cohort_id, cohorts(name, starts_on, weeks, status)")
        .eq("id", teamId)
        .maybeSingle(),
      supabase.from("team_members").select("student_id, team_role").eq("team_id", teamId),
      supabase.from("team_mentors").select("mentor_id, is_interim_admin").eq("team_id", teamId),
      supabase
        .from("projects")
        .select("id, question, summary, status")
        .eq("team_id", teamId)
        .maybeSingle(),
    ]);
  if (!team) return null;

  const names = await getNames([
    ...(members ?? []).map((m) => m.student_id),
    ...(mentors ?? []).map((m) => m.mentor_id),
  ]);

  return {
    team,
    project,
    names,
    members: (members ?? []).map((m) => ({
      id: m.student_id,
      role: m.team_role,
      name: names.get(m.student_id)?.name ?? "Teammate",
    })),
    mentors: (mentors ?? []).map((m) => ({
      id: m.mentor_id,
      interim: m.is_interim_admin,
      name: names.get(m.mentor_id)?.name ?? "Mentor",
    })),
  };
}

export type TeamContext = NonNullable<Awaited<ReturnType<typeof getTeamContext>>>;
