"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  aboutYouSchema,
  interestsSchema,
  howYouWorkSchema,
  goalSchema,
} from "@/lib/validation/onboarding";
import { resolvePostLoginDestination } from "@/lib/auth/post-login";
import { listValue, textValue, type EchoedValues } from "@/lib/forms";

export type StepState =
  | ({
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
      saved?: boolean;
    } & EchoedValues)
  | null;

async function requireStudent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  // Nothing about an under-18 is collected until a parent approves.
  const { data: profile } = await supabase.from("profiles").select("status").eq("id", user.id).single();
  if (profile?.status !== "active") redirect(await resolvePostLoginDestination());
  return { supabase, userId: user.id };
}

export async function saveAboutYouAction(
  _prev: StepState,
  formData: FormData,
): Promise<StepState> {
  const values = {
    schoolLevel: textValue(formData.get("schoolLevel")),
    schoolName: textValue(formData.get("schoolName")),
    timezone: textValue(formData.get("timezone")),
  };
  const parsed = aboutYouSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values };

  const { supabase, userId } = await requireStudent();
  const { error } = await supabase.from("student_profiles").upsert({
    user_id: userId,
    school_level: parsed.data.schoolLevel,
    school_name: parsed.data.schoolName || null,
    timezone: parsed.data.timezone,
  });
  if (error) return { error: "Couldn't save that. Try again.", values };
  return { saved: true };
}

export async function saveInterestsAction(
  _prev: StepState,
  formData: FormData,
): Promise<StepState> {
  const values = { curiosity: textValue(formData.get("curiosity")) };
  const listValues = { subjects: listValue(formData, "subjects") };
  const parsed = interestsSchema.safeParse({ ...values, ...listValues });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values, listValues };
  }

  const { supabase, userId } = await requireStudent();
  const { error } = await supabase.from("student_profiles").upsert({
    user_id: userId,
    subjects: parsed.data.subjects,
    curiosity: parsed.data.curiosity,
  });
  if (error) return { error: "Couldn't save that. Try again.", values, listValues };
  return { saved: true };
}

export async function saveHowYouWorkAction(
  _prev: StepState,
  formData: FormData,
): Promise<StepState> {
  const values = {
    hoursPerWeek: textValue(formData.get("hoursPerWeek")),
    preferredRole: textValue(formData.get("preferredRole")),
  };
  const listValues = { freeSlots: listValue(formData, "freeSlots") };
  const parsed = howYouWorkSchema.safeParse({ ...values, ...listValues });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values, listValues };
  }

  const { supabase, userId } = await requireStudent();
  const { error } = await supabase.from("student_profiles").upsert({
    user_id: userId,
    hours_per_week: parsed.data.hoursPerWeek,
    free_slots: parsed.data.freeSlots,
    preferred_role: parsed.data.preferredRole,
  });
  if (error) return { error: "Couldn't save that. Try again.", values, listValues };
  return { saved: true };
}

export async function saveGoalAndFinishAction(
  _prev: StepState,
  formData: FormData,
): Promise<StepState> {
  const values = { goal: textValue(formData.get("goal")) };
  const parsed = goalSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values };

  const { supabase, userId } = await requireStudent();
  const { error } = await supabase
    .from("student_profiles")
    .upsert({ user_id: userId, goal: parsed.data.goal, onboarding_done: true });
  if (error) return { error: "Couldn't save that. Try again.", values };

  // Join the open cohort, if one exists (ARCHITECTURE.md §6: "added to the
  // cohort waitlist" when enrolment is open; otherwise they just wait).
  const { data: cohort } = await supabase
    .from("cohorts")
    .select("id")
    .eq("status", "enrolling")
    .order("starts_on", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (cohort) {
    await supabase
      .from("enrolments")
      .upsert(
        { cohort_id: cohort.id, student_id: userId },
        { onConflict: "cohort_id,student_id", ignoreDuplicates: true },
      );
  }

  // Straight to Home. Its next-step card already says whether they got a
  // cohort place or are on the waitlist (/app/onboarding/done still exists
  // for that waitlist message).
  redirect("/app");
}
