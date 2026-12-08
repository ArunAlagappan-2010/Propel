"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import type { Database } from "@/lib/supabase/types";
import { textValue, type EchoedValues } from "@/lib/forms";

type CohortStatus = Database["public"]["Enums"]["cohort_status"];

export type CohortActionState =
  | ({
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    } & EchoedValues)
  | null;

const createCohortSchema = z.object({
  name: z.string().trim().min(2, "Name it something students will recognise"),
  startsOn: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Pick a start date"),
  weeks: z.coerce
    .number()
    .int("Weeks must be a whole number")
    .min(1, "At least 1 week")
    .max(52, "52 weeks at most"),
});

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") throw new Error("Admins only");
  return supabase;
}

export async function createCohortAction(
  _prev: CohortActionState,
  formData: FormData,
): Promise<CohortActionState> {
  const values = {
    name: textValue(formData.get("name")),
    startsOn: textValue(formData.get("startsOn")),
    weeks: textValue(formData.get("weeks")),
  };
  const parsed = createCohortSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values };

  const supabase = await requireAdmin();
  const { error } = await supabase.from("cohorts").insert({
    name: parsed.data.name,
    starts_on: parsed.data.startsOn,
    weeks: parsed.data.weeks,
  });
  if (error) return { error: error.message, values };

  revalidatePath("/admin/cohorts");
  // No values on success: the form should clear, ready for the next cohort.
  return null;
}

export async function setCohortStatusAction(cohortId: string, status: CohortStatus) {
  const supabase = await requireAdmin();
  await supabase.from("cohorts").update({ status }).eq("id", cohortId);
  await supabase.rpc("log_audit_event", {
    p_action: "cohort_status_changed",
    p_detail: { cohort_id: cohortId, status },
  });
  revalidatePath("/admin/cohorts");
}
