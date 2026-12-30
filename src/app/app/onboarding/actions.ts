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
import { addToDraft } from "@/lib/onboarding/store";
import { listValue, textValue, type EchoedValues } from "@/lib/forms";

export type StepState =
  | ({
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
      saved?: boolean;
    } & EchoedValues)
  | null;

/**
 * Each screen's answers go into a cookie in the student's browser, not the
 * database: we don't know their age yet, and nothing about an under-18 is
 * stored until a parent approves (see lib/onboarding/draft.ts).
 */
async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return user.id;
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

  await addToDraft(await requireUserId(), parsed.data);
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

  await addToDraft(await requireUserId(), parsed.data);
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

  await addToDraft(await requireUserId(), parsed.data);
  return { saved: true };
}

export async function saveGoalAndFinishAction(
  _prev: StepState,
  formData: FormData,
): Promise<StepState> {
  const values = { goal: textValue(formData.get("goal")) };
  const parsed = goalSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values };

  await addToDraft(await requireUserId(), parsed.data);

  // Straight to Home. An active student's answers are saved on the way; anyone
  // else is asked for their date of birth there first.
  const destination = await resolvePostLoginDestination();
  if (destination === "/app/onboarding") return { error: "Couldn't save that. Try again.", values };
  redirect(destination);
}
