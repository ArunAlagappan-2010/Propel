"use server";

import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { siteUrl } from "@/lib/site-url";
import { textValue, type EchoedValues } from "@/lib/forms";

const schema = z.object({ email: z.email("Enter a valid email") });

export type ResetState =
  | ({
      sent?: boolean;
      fieldErrors?: Record<string, string[] | undefined>;
    } & EchoedValues)
  | null;

export async function requestPasswordResetAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const values = { email: textValue(formData.get("email")) };
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/confirm?next=/reset-password/confirm`,
  });
  // Don't reveal whether the email exists either way — always report sent.
  if (error) console.error("[reset-password]", error.message);

  return { sent: true };
}
