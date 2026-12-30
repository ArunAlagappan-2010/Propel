"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolvePostLoginDestination } from "@/lib/auth/post-login";
import { loginOutcome } from "@/lib/auth/login-outcome";
import {
  composeDateOfBirth,
  signupSchema,
  loginSchema,
  mentorApplySchema,
  parentConsentRequestSchema,
} from "@/lib/validation/auth";
import {
  sendEmail,
  parentConsentRequestEmail,
} from "@/lib/services/email";
import { siteUrl } from "@/lib/site-url";
import { authErrorMessage } from "@/lib/auth/error-message";
import { listValue, textValue, type EchoedValues } from "@/lib/forms";

export type ActionState =
  | ({
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
      needsEmailConfirmation?: boolean;
      /** Log-in was refused only because the address isn't confirmed yet. */
      unconfirmed?: boolean;
    } & EchoedValues)
  | null;

/** Where the link in a confirmation email brings people back to. */
const confirmUrl = () => `${siteUrl()}/auth/confirm`;

export async function signUpAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = {
    displayName: textValue(formData.get("displayName")),
    email: textValue(formData.get("email")),
    dobDay: textValue(formData.get("dobDay")),
    dobMonth: textValue(formData.get("dobMonth")),
    dobYear: textValue(formData.get("dobYear")),
  };
  const parsed = signupSchema.safeParse({
    displayName: values.displayName,
    email: values.email,
    password: formData.get("password"),
    dateOfBirth: composeDateOfBirth(values.dobDay, values.dobMonth, values.dobYear),
  });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values };
  }
  const { displayName, email, password, dateOfBirth } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: confirmUrl(),
      data: { display_name: displayName, date_of_birth: dateOfBirth, role: "student" },
    },
  });

  if (error) return { error: authErrorMessage(error), values };
  if (!data.session) return { needsEmailConfirmation: true, values: { email } };

  redirect(await resolvePostLoginDestination());
}

export async function logInAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = { email: textValue(formData.get("email")) };
  const parsed = loginSchema.safeParse({
    email: values.email,
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return {
      error: authErrorMessage(error),
      unconfirmed: error.code === "email_not_confirmed",
      values,
    };
  }

  const outcome = loginOutcome(await resolvePostLoginDestination());
  if ("error" in outcome) {
    // Nowhere to send them, so don't leave a half-working session behind.
    await supabase.auth.signOut();
    return { error: outcome.error, values };
  }
  redirect(outcome.redirectTo);
}

export type ResendState = { sent?: boolean; error?: string } | null;

/** Sends the confirmation link again. Never says whether the account exists. */
export async function resendConfirmationAction(
  _prev: ResendState,
  formData: FormData,
): Promise<ResendState> {
  const parsed = parentConsentRequestSchema.shape.parentEmail.safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Enter a valid email" };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data,
    options: { emailRedirectTo: confirmUrl() },
  });
  if (error) {
    console.error("[resend-confirmation]", error.code, error.message);
    if (error.code?.startsWith("over_")) return { error: authErrorMessage(error) };
    if (/sending .*email/i.test(error.message)) {
      return { error: "We couldn't send the email. Try again later." };
    }
  }
  return { sent: true };
}

export async function logOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestParentConsentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = { parentEmail: textValue(formData.get("parentEmail")) };
  const parsed = parentConsentRequestSchema.safeParse(values);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: token, error } = await supabase.rpc("request_parental_consent", {
    p_parent_email: parsed.data.parentEmail,
  });
  if (error) return { error: "Couldn't save that. Try again.", values };
  // No token = a parent already approved this account: nothing to send, so
  // move the student on instead of emailing a dead link.
  if (!token) redirect(await resolvePostLoginDestination());

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .single();

  const consentUrl = `${siteUrl()}/consent/${token}`;
  try {
    await sendEmail(
      parentConsentRequestEmail({
        parentEmail: parsed.data.parentEmail,
        studentDisplayName: profile?.display_name ?? "A student",
        consentUrl,
      }),
    );
  } catch (e) {
    console.error("[parent-consent]", e);
    return { error: "We couldn't send the email to your parent. Try again in a few minutes.", values };
  }

  redirect("/consent-pending");
}

export async function mentorApplyAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = {
    displayName: textValue(formData.get("displayName")),
    email: textValue(formData.get("email")),
    level: textValue(formData.get("level")),
    bio: textValue(formData.get("bio")),
  };
  const listValues = {
    subjects: listValue(formData, "subjects"),
  };
  const parsed = mentorApplySchema.safeParse({
    displayName: values.displayName,
    email: values.email,
    password: formData.get("password"),
    level: values.level,
    subjects: listValues.subjects,
    bio: values.bio,
  });
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values, listValues };
  }
  const { displayName, email, password, level, subjects, bio } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: confirmUrl(),
      // The application travels with the account: there is no session to save
      // it with until the email is confirmed. resolvePostLoginDestination() files it
      // at the first log-in.
      data: {
        display_name: displayName,
        role: "mentor",
        mentor_application: { level, subjects, bio },
      },
    },
  });
  if (error) return { error: authErrorMessage(error), values, listValues };
  if (!data.session || !data.user) return { needsEmailConfirmation: true, values: { email } };

  const { error: profileError } = await supabase.from("mentor_profiles").insert({
    user_id: data.user.id,
    level,
    subjects,
    bio,
  });
  if (profileError) return { error: profileError.message, values, listValues };

  redirect("/mentor/status");
}
