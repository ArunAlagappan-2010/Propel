"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { resolvePostLoginDestination } from "@/lib/auth/post-login";
import { composeDateOfBirth, dateOfBirthSchema } from "@/lib/validation/auth";
import { textValue } from "@/lib/forms";
import type { ActionState } from "@/app/(auth)/actions";

export async function saveDateOfBirthAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = {
    dobDay: textValue(formData.get("dobDay")),
    dobMonth: textValue(formData.get("dobMonth")),
    dobYear: textValue(formData.get("dobYear")),
  };
  const parsed = dateOfBirthSchema.safeParse(
    composeDateOfBirth(values.dobDay, values.dobMonth, values.dobYear),
  );
  if (!parsed.success) {
    return { fieldErrors: { dateOfBirth: [parsed.error.issues[0].message] }, values };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Set once, never changed: a database trigger refuses a second date.
  const { error } = await supabase
    .from("profiles")
    .update({ date_of_birth: parsed.data })
    .eq("id", user.id)
    .is("date_of_birth", null);
  if (error) {
    console.error("[date-of-birth]", error.message);
    return { error: "Couldn't save that. Try again.", values };
  }

  // 18+ accounts become active here and their profile answers are saved.
  const destination = await resolvePostLoginDestination();
  revalidatePath("/app", "layout");
  redirect(destination);
}
