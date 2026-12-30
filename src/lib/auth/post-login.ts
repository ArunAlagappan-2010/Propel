import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readCompleteDraft, saveStudentProfile } from "@/lib/onboarding/store";
import { isUnder18, mentorApplySchema } from "@/lib/validation/auth";

const applicationSchema = mentorApplySchema.pick({ level: true, subjects: true, bio: true });

/**
 * Where to send a signed-in user right now. Centralised so the signup flow,
 * the login form, and the route guard (middleware, once it grows role logic
 * in a later phase) all agree — ARCHITECTURE.md §4's route guard and §5's
 * age branch, expressed as one function instead of duplicated redirects.
 */
export async function resolvePostLoginDestination(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return "/login";

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status, date_of_birth")
    .eq("id", user.id)
    .single();

  if (!profile) return "/login";
  if (profile.status === "suspended") return "/login?suspended=1";

  if (profile.role === "admin") {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.currentLevel !== "aal2") return "/admin/2fa";
    return "/admin";
  }

  if (profile.role === "mentor") {
    const { data: mentorProfile, error } = await supabase
      .from("mentor_profiles")
      .select("status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!mentorProfile && !error) {
      // First log-in after confirming the email: file the application that was
      // filled in at sign-up. The database starts it as pending.
      const application = applicationSchema.safeParse(user.user_metadata?.mentor_application);
      if (application.success) {
        const { error: saveError } = await supabase
          .from("mentor_profiles")
          .insert({ user_id: user.id, ...application.data });
        if (saveError) console.error("[mentor-application]", saveError.message);
      }
    }
    return mentorProfile?.status === "approved" ? "/mentor" : "/mentor/status";
  }

  // role === 'student'
  if (profile.status === "consent_pending") {
    // The profile questions come first, then the date of birth on Home. Once
    // the date is in, Home also handles the parent's approval.
    if (!profile.date_of_birth) {
      return (await readCompleteDraft(user.id)) ? "/app" : "/app/onboarding";
    }
    if (isUnder18(profile.date_of_birth)) return "/app";
    // 18+ accounts never need parental consent (handle_new_user() starts
    // everyone at consent_pending). The database checks the age again.
    const { error } = await supabase.rpc("activate_adult_student");
    if (error) console.error("[activate-student]", error.message);
  }

  const { data: studentProfile } = await supabase
    .from("student_profiles")
    .select("onboarding_done")
    .eq("user_id", user.id)
    .maybeSingle();
  if (studentProfile?.onboarding_done) return "/app";

  // Active now, so answers waiting in this browser can be saved.
  const draft = await readCompleteDraft(user.id);
  return draft && (await saveStudentProfile(supabase, user.id, draft)) ? "/app" : "/app/onboarding";
}
