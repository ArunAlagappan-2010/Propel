import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolvePostLoginDestination } from "@/lib/auth/post-login";
import type { Database } from "@/lib/supabase/types";
import { adminCheckPassed } from "@/lib/auth/admin-check";

export type Role = Database["public"]["Enums"]["propel_role"];

export type Viewer = {
  id: string;
  email: string | undefined;
  displayName: string;
  username: string | null;
  role: Role;
  status: Database["public"]["Enums"]["profile_status"];
};

/** The signed-in user and their profile, once per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, username, role, status")
    .eq("id", user.id)
    .single();
  if (!profile) return null;
  return {
    id: user.id,
    email: user.email,
    displayName: profile.display_name,
    username: profile.username,
    role: profile.role,
    status: profile.status,
  };
});

/**
 * Guard for Home and the frame around it: the one part of the student portal
 * open before the account is active, because the date of birth and the
 * parent's approval are asked for there. Check `viewer.status`.
 */
export async function requireStudentHome(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.status === "suspended") redirect("/login?suspended=1");
  if (viewer.role !== "student") redirect(viewer.role === "admin" ? "/admin" : "/mentor");
  if (viewer.status === "consent_pending") {
    const destination = await resolvePostLoginDestination();
    if (destination !== "/app") redirect(destination);
    return viewer;
  }
  const supabase = await createClient();
  const { data: sp } = await supabase
    .from("student_profiles")
    .select("onboarding_done")
    .eq("user_id", viewer.id)
    .maybeSingle();
  if (!sp?.onboarding_done) redirect("/app/onboarding");
  return viewer;
}

/** Guard for every other student page: active accounts only (ARCHITECTURE.md §4). */
export async function requireStudent(): Promise<Viewer> {
  const viewer = await requireStudentHome();
  if (viewer.status !== "active") redirect("/app");
  return viewer;
}

/** Mentor portal guard. Admins may use it too (interim mentors, DECISIONS.md #8). */
export async function requireMentor(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/mentor/login");
  if (viewer.status === "suspended") redirect("/login?suspended=1");
  if (viewer.role === "admin") {
    if (!(await adminCheckPassed())) redirect("/admin/2fa");
    return viewer;
  }
  if (viewer.role !== "mentor") redirect("/app");
  const supabase = await createClient();
  const { data: mp } = await supabase
    .from("mentor_profiles")
    .select("status")
    .eq("user_id", viewer.id)
    .maybeSingle();
  if (mp?.status !== "approved") redirect("/mentor/status");
  return viewer;
}

/** Admin console guard: role, then 2FA. Non-admins get a 404, not a hint. */
export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/admin/login");
  if (viewer.role !== "admin") notFound();
  if (!(await adminCheckPassed())) redirect("/admin/2fa");
  return viewer;
}

/** Display names for a set of user ids (profiles rows themselves stay private). */
export async function getNames(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  const map = new Map<string, { name: string; username: string | null; role: Role }>();
  if (!unique.length) return map;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_profiles", { p_ids: unique });
  for (const row of data ?? []) {
    map.set(row.id, { name: row.display_name, username: row.username, role: row.role });
  }
  return map;
}
