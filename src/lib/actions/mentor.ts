"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./team";

async function userClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");
  return { supabase, userId: user.id };
}

export async function answerQuestionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const questionId = String(formData.get("questionId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 5) return { error: "Write an answer first" };
  const { supabase, userId } = await userClient();
  const { error } = await supabase
    .from("answers")
    .insert({ question_id: questionId, mentor_id: userId, body });
  if (error) return { error: "Couldn't post your answer." };
  revalidatePath("/mentor/questions");
  revalidatePath("/mentor");
  return { ok: true };
}

const hoursSchema = z.object({
  cohortId: z.string().uuid("Pick a cohort"),
  startsAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Pick a date and time"),
  meetingUrl: z
    .string()
    .trim()
    .refine((v) => /^https:\/\/meet\.google\.com\//.test(v), "Use a Google Meet link"),
  tzOffset: z.coerce.number().optional(),
  weeks: z.coerce.number().int().min(1).max(12).default(1),
});

/** A weekly office-hours slot, repeated for `weeks` weeks. */
export async function createOfficeHoursAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = hoursSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const local = new Date(parsed.data.startsAt + "Z");
  const first = new Date(local.getTime() + (parsed.data.tzOffset ?? 0) * 60_000);
  const { supabase, userId } = await userClient();
  const rows = Array.from({ length: parsed.data.weeks }, (_, i) => ({
    mentor_id: userId,
    cohort_id: parsed.data.cohortId,
    starts_at: new Date(first.getTime() + i * 7 * 86_400_000).toISOString(),
    meeting_url: parsed.data.meetingUrl,
  }));
  const { error } = await supabase.from("office_hours").insert(rows);
  if (error) return { error: "Couldn't save your office hours." };
  revalidatePath("/mentor/office-hours");
  return { ok: true };
}

export async function deleteOfficeHoursAction(id: string) {
  const { supabase } = await userClient();
  await supabase.from("office_hours").delete().eq("id", id);
  revalidatePath("/mentor/office-hours");
}
