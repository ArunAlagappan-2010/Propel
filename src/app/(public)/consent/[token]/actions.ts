"use server";

import { createClient } from "@/lib/supabase/server";

export type DecisionState = { error?: string; decided?: "approved" | "declined" } | null;

export async function decideConsentAction(
  _prev: DecisionState,
  formData: FormData,
): Promise<DecisionState> {
  const token = formData.get("token");
  const approve = formData.get("decision") === "approve";
  if (typeof token !== "string") return { error: "Missing token" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("decide_parental_consent", {
    p_token: token,
    p_approve: approve,
  });
  if (error) return { error: error.message };
  return { decided: data === "approved" ? "approved" : "declined" };
}
