"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import {
  assignRoles,
  describeSlot,
  sharedSlots,
  suggestArrangements,
  type Candidate,
} from "@/lib/team-builder/scoring";
import type { FormState } from "./team";

async function adminClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") throw new Error("Admins only");
  // Same second-factor rule as the admin pages (requireAdmin) — a password
  // alone must not be enough to call admin actions directly.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") throw new Error("Two-factor sign-in required");
  return { supabase, userId: user.id };
}

async function audit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  action: string,
  detail: Record<string, unknown>,
) {
  await supabase.rpc("log_audit_event", { p_action: action, p_detail: detail as never });
}

// Team builder -----------------------------------------------------------------
export async function loadCandidates(cohortId: string): Promise<Candidate[]> {
  const { supabase } = await adminClient();
  const { data: enrolled } = await supabase.from("enrolments").select("student_id").eq("cohort_id", cohortId);
  const ids = (enrolled ?? []).map((e) => e.student_id);
  if (!ids.length) return [];
  const [{ data: sps }, { data: profiles }] = await Promise.all([
    supabase
      .from("student_profiles")
      .select("user_id, subjects, free_slots, school_level, preferred_role, timezone")
      .in("user_id", ids),
    supabase.from("profiles").select("id, display_name, date_of_birth, status").in("id", ids),
  ]);
  const now = Date.now();
  return (profiles ?? [])
    .filter((p) => p.status === "active")
    .map((p) => {
      const sp = (sps ?? []).find((s) => s.user_id === p.id);
      return {
        id: p.id,
        name: p.display_name,
        subjects: sp?.subjects ?? [],
        freeSlots: Array.isArray(sp?.free_slots) ? (sp!.free_slots as string[]) : [],
        level: sp?.school_level ?? null,
        role: sp?.preferred_role ?? null,
        timezone: sp?.timezone ?? null,
        age: p.date_of_birth
          ? Math.floor((now - new Date(p.date_of_birth).getTime()) / (365.25 * 86_400_000))
          : null,
      };
    });
}

export async function generateSuggestionsAction(cohortId: string) {
  const { supabase } = await adminClient();
  const candidates = await loadCandidates(cohortId);
  const options = suggestArrangements(candidates, 3);
  await supabase.from("team_suggestions").delete().eq("cohort_id", cohortId);
  if (options.length) {
    await supabase.from("team_suggestions").insert(
      options.map((o) => ({ cohort_id: cohortId, arrangement: o.arrangement, score: o.score })),
    );
  }
  revalidatePath("/admin/team-builder");
}

const confirmSchema = z.object({
  cohortId: z.string().uuid(),
  teams: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        members: z.array(z.string().uuid()).min(1),
        mentorId: z.string().uuid().nullable(),
      }),
    )
    .min(1),
});

/**
 * Confirm teams (ARCHITECTURE.md §8): lock teams, give roles, assign a mentor
 * (or the admin as interim mentor), set up each project, pick the check-in
 * time from the best shared slot, notify students, move the cohort to active.
 */
export async function confirmTeamsAction(payload: string): Promise<{ error?: string }> {
  let json: unknown;
  try {
    json = JSON.parse(payload);
  } catch {
    json = null;
  }
  const parsed = confirmSchema.safeParse(json);
  if (!parsed.success) return { error: "Every team needs a name and at least one member." };
  const { supabase, userId } = await adminClient();
  const { cohortId, teams } = parsed.data;

  const { count: existing } = await supabase
    .from("teams")
    .select("id", { count: "exact", head: true })
    .eq("cohort_id", cohortId);
  if (existing) return { error: "This cohort already has teams." };

  const { data: cohort } = await supabase.from("cohorts").select("weeks").eq("id", cohortId).single();
  const candidates = await loadCandidates(cohortId);
  const byId = new Map(candidates.map((c) => [c.id, c]));

  for (const t of teams) {
    const members = t.members.map((id) => byId.get(id)).filter((m): m is Candidate => Boolean(m));
    const slot = describeSlot(sharedSlots(members)[0]);
    const { data: team, error } = await supabase
      .from("teams")
      .insert({ cohort_id: cohortId, name: t.name, checkin_day_time: slot })
      .select("id")
      .single();
    if (error || !team) return { error: `Couldn't create ${t.name}.` };

    const roles = assignRoles(members);
    await supabase.from("team_members").insert(
      members.map((m) => ({ team_id: team.id, student_id: m.id, team_role: roles.get(m.id)! })),
    );
    await supabase.from("team_mentors").insert({
      team_id: team.id,
      mentor_id: t.mentorId ?? userId,
      is_interim_admin: !t.mentorId,
    });
    await supabase.rpc("create_team_project", { p_team: team.id, p_weeks: cohort?.weeks ?? 10 });
    await supabase.from("notifications").insert(
      members.map((m) => ({ user_id: m.id, type: "team_ready", link: "/app/team/chat" })),
    );
  }

  await supabase.from("cohorts").update({ status: "active" }).eq("id", cohortId);
  await supabase.from("team_suggestions").delete().eq("cohort_id", cohortId);
  await audit(supabase, "teams_confirmed", { cohort_id: cohortId, teams: teams.length });
  revalidatePath("/admin/team-builder");
  revalidatePath("/admin/cohorts");
  return {};
}

export async function assignMentorAction(teamId: string, formData: FormData) {
  const { supabase, userId } = await adminClient();
  const mentorId = String(formData.get("mentorId") ?? "");
  await supabase.from("team_mentors").delete().eq("team_id", teamId);
  await supabase.from("team_mentors").insert({
    team_id: teamId,
    mentor_id: mentorId || userId,
    is_interim_admin: !mentorId,
  });
  await audit(supabase, "mentor_assigned", { team_id: teamId, mentor_id: mentorId || userId });
  revalidatePath("/admin/team-builder");
}

// Mentors ------------------------------------------------------------------------
export async function setMentorStatusAction(
  mentorId: string,
  status: Database["public"]["Enums"]["mentor_status"],
) {
  const { supabase } = await adminClient();
  await supabase.from("mentor_profiles").update({ status }).eq("user_id", mentorId);
  await audit(supabase, "mentor_status_changed", { mentor_id: mentorId, status });
  revalidatePath("/admin/mentors");
}

// Reports ------------------------------------------------------------------------
export async function resolveReportAction(reportId: string) {
  const { supabase } = await adminClient();
  await supabase.from("reports").update({ status: "resolved" }).eq("id", reportId);
  await audit(supabase, "report_resolved", { report_id: reportId });
  revalidatePath("/admin");
}

// Content --------------------------------------------------------------------------
const lessonSchema = z.object({
  title: z.string().trim().min(2, "Name the lesson").max(150),
  skill: z.string().trim().max(80).optional(),
  milestonePosition: z.coerce.number().int().min(0).max(5).optional(),
  muxPlaybackId: z.string().trim().max(120).optional(),
});

export async function createLessonAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = lessonSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await adminClient();
  const { error } = await supabase.from("lessons").insert({
    title: parsed.data.title,
    skill: parsed.data.skill || null,
    milestone_position: parsed.data.milestonePosition || null,
    mux_playback_id: parsed.data.muxPlaybackId || null,
    created_by: userId,
  });
  if (error) return { error: "Couldn't save the lesson." };
  revalidatePath("/admin/content");
  return { ok: true };
}

export async function setLessonStatusAction(
  lessonId: string,
  status: Database["public"]["Enums"]["lesson_status"],
) {
  const { supabase } = await adminClient();
  await supabase.from("lessons").update({ status }).eq("id", lessonId);
  revalidatePath("/admin/content");
}

const ideaSchema = z.object({
  question: z.string().trim().min(10, "Write the research question").max(300),
  subject: z.string().trim().max(60).optional(),
  level: z.enum(["middle", "high", "college"]).optional().or(z.literal("")),
});

export async function createIdeaAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = ideaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await adminClient();
  const { error } = await supabase.from("ideas").insert({
    question: parsed.data.question,
    subject: parsed.data.subject || null,
    level: parsed.data.level || null,
    created_by: userId,
  });
  if (error) return { error: "Couldn't save the idea." };
  revalidatePath("/admin/content");
  return { ok: true };
}

// Showcases ------------------------------------------------------------------------
const showcaseSchema = z.object({
  cohortId: z.string().uuid("Pick a cohort"),
  startsAt: z
    .string()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Pick a date and time")
    .optional(),
  tzOffset: z.coerce.number().optional(),
  meetingUrl: z.string().trim().optional(),
  recordingUrl: z.string().trim().url("That recording link doesn't look right").optional().or(z.literal("")),
});

/** Schedule Showcase Day (or update it) and put every team in the run order. */
export async function saveShowcaseAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = showcaseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { cohortId, startsAt, tzOffset, meetingUrl, recordingUrl } = parsed.data;
  if (meetingUrl && !/^https:\/\/meet\.google\.com\//.test(meetingUrl)) {
    return { error: "Use a Google Meet link" };
  }
  const at = startsAt
    ? new Date(new Date(startsAt + "Z").getTime() + (tzOffset ?? 0) * 60_000).toISOString()
    : null;
  const { supabase } = await adminClient();

  const { data: existing } = await supabase.from("showcases").select("id").eq("cohort_id", cohortId).maybeSingle();
  const row = { starts_at: at, meeting_url: meetingUrl || null, recording_url: recordingUrl || null };
  const { data: showcase, error } = existing
    ? await supabase.from("showcases").update(row).eq("id", existing.id).select("id").single()
    : await supabase.from("showcases").insert({ cohort_id: cohortId, ...row }).select("id").single();
  if (error || !showcase) return { error: "Couldn't save Showcase Day." };

  const [{ data: teams }, { data: slots }] = await Promise.all([
    supabase.from("teams").select("id").eq("cohort_id", cohortId).order("name"),
    supabase.from("showcase_slots").select("team_id, position").eq("showcase_id", showcase.id),
  ]);
  const have = new Set((slots ?? []).map((s) => s.team_id));
  let pos = Math.max(0, ...(slots ?? []).map((s) => s.position));
  const missing = (teams ?? []).filter((t) => !have.has(t.id));
  if (missing.length) {
    await supabase
      .from("showcase_slots")
      .insert(missing.map((t) => ({ showcase_id: showcase.id, team_id: t.id, position: ++pos })));
  }
  await supabase.from("cohorts").update({ status: "showcase" }).eq("id", cohortId).eq("status", "active");
  revalidatePath("/admin/showcases");
  return { ok: true };
}

export async function moveSlotAction(showcaseId: string, teamId: string, direction: -1 | 1) {
  const { supabase } = await adminClient();
  const { data: slots } = await supabase
    .from("showcase_slots")
    .select("team_id, position")
    .eq("showcase_id", showcaseId)
    .order("position");
  const list = slots ?? [];
  const i = list.findIndex((s) => s.team_id === teamId);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return;
  await supabase.from("showcase_slots").update({ position: list[j].position })
    .eq("showcase_id", showcaseId).eq("team_id", list[i].team_id);
  await supabase.from("showcase_slots").update({ position: list[i].position })
    .eq("showcase_id", showcaseId).eq("team_id", list[j].team_id);
  revalidatePath("/admin/showcases");
}

export async function adminSetPublishedAction(projectId: string, published: boolean) {
  const { supabase } = await adminClient();
  await supabase.from("project_pages").update({ published }).eq("project_id", projectId);
  await audit(supabase, published ? "project_published" : "project_unpublished", { project_id: projectId });
  revalidatePath("/admin/showcases");
  revalidatePath("/projects");
}

export async function adminCompleteProjectAction(projectId: string) {
  const { supabase } = await adminClient();
  await supabase.rpc("complete_project", { p_project: projectId });
  revalidatePath("/admin/showcases");
}

export async function goToTeamBuilder(formData: FormData) {
  redirect(`/admin/team-builder?cohort=${String(formData.get("cohort") ?? "")}`);
}
