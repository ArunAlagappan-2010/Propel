import "server-only";
import { cookies } from "next/headers";
import type { createClient } from "@/lib/supabase/server";
import {
  completeDraft,
  decodeDraft,
  DRAFT_COOKIE,
  encodeDraft,
  type CompleteDraft,
  type Draft,
} from "./draft";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function readCompleteDraft(userId: string): Promise<CompleteDraft | null> {
  return completeDraft(decodeDraft((await cookies()).get(DRAFT_COOKIE)?.value, userId));
}

/** Adds one screen's answers. Only callable from a server action. */
export async function addToDraft(userId: string, answers: Draft): Promise<void> {
  const store = await cookies();
  const draft = { ...decodeDraft(store.get(DRAFT_COOKIE)?.value, userId), ...answers };
  store.set(DRAFT_COOKIE, encodeDraft(userId, draft), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    // Outlasts the 14 days a parent has to answer.
    maxAge: 60 * 60 * 24 * 30,
  });
}

/** Saves an active student's answers and enrols them in the open cohort, if there is one. */
export async function saveStudentProfile(
  supabase: Supabase,
  userId: string,
  draft: CompleteDraft,
): Promise<boolean> {
  const { error } = await supabase.from("student_profiles").upsert({
    user_id: userId,
    school_level: draft.schoolLevel,
    school_name: draft.schoolName || null,
    timezone: draft.timezone,
    subjects: draft.subjects,
    curiosity: draft.curiosity,
    hours_per_week: draft.hoursPerWeek,
    free_slots: draft.freeSlots,
    preferred_role: draft.preferredRole,
    goal: draft.goal,
    onboarding_done: true,
  });
  if (error) {
    console.error("[onboarding]", error.message);
    return false;
  }

  // Join the open cohort, if one exists (ARCHITECTURE.md §6: "added to the
  // cohort waitlist" when enrolment is open). Otherwise they wait, and the
  // database adds them when an admin opens the next one.
  const { data: cohort } = await supabase
    .from("cohorts")
    .select("id")
    .eq("status", "enrolling")
    .order("starts_on", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (cohort) {
    const { error: enrolError } = await supabase
      .from("enrolments")
      .upsert(
        { cohort_id: cohort.id, student_id: userId },
        { onConflict: "cohort_id,student_id", ignoreDuplicates: true },
      );
    if (enrolError) console.error("[enrol]", enrolError.message);
  }

  try {
    (await cookies()).delete(DRAFT_COOKIE);
  } catch {
    // Cookies are read-only while a page renders. The leftover draft is
    // ignored once onboarding_done is set, and expires by itself.
  }
  return true;
}
