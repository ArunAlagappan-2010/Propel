"use server";

import { revalidatePath } from "next/cache";
import { adminCheckPassed } from "@/lib/auth/admin-check";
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
  if (!(await adminCheckPassed())) throw new Error("Two-factor sign-in required");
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
  if (error) {
    console.error("[create-cohort]", error.message);
    return { error: "Couldn't create the cohort. Try again.", values };
  }

  revalidatePath("/admin/cohorts");
  // No values on success: the form should clear, ready for the next cohort.
  return null;
}

export async function setCohortStatusAction(
  cohortId: string,
  status: CohortStatus,
): Promise<{ error?: string }> {
  const supabase = await requireAdmin();
  if (status === "active") {
    // Confirming teams is what starts a cohort. Without teams its students
    // would wait for one forever.
    const { count } = await supabase
      .from("teams")
      .select("id", { count: "exact", head: true })
      .eq("cohort_id", cohortId);
    if (!count) return { error: "Build the teams first." };
  }
  // Opening enrolment also adds everyone on the waitlist (database trigger).
  const { error } = await supabase.from("cohorts").update({ status }).eq("id", cohortId);
  if (error) {
    console.error("[cohort-status]", error.message);
    return { error: "Couldn't update the cohort. Try again." };
  }
  await supabase.rpc("log_audit_event", {
    p_action: "cohort_status_changed",
    p_detail: { cohort_id: cohortId, status },
  });
  revalidatePath("/admin/cohorts");
  return {};
}
