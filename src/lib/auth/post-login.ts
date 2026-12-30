import "server-only";
import { createClient } from "@/lib/supabase/server";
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
    if (profile.date_of_birth && !isUnder18(profile.date_of_birth)) {
      // 18+ accounts never need parental consent — flip them to active and
      // continue, instead of stranding them on a consent screen they don't
      // need (handle_new_user() always starts everyone at consent_pending).
      await supabase.rpc("activate_adult_student");
      return "/app/onboarding";
    }

    // RPC, not a table read — see get_my_consent_request() for why.
    const { data: consent } = await supabase.rpc("get_my_consent_request").maybeSingle();

    return consent ? "/consent-pending" : "/signup/parent-email";
  }

  const { data: studentProfile } = await supabase
    .from("student_profiles")
    .select("onboarding_done")
    .eq("user_id", user.id)
    .maybeSingle();

  return studentProfile?.onboarding_done ? "/app" : "/app/onboarding";
}
