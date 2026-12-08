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

const questionSchema = z.object({
  teamId: z.string().uuid("Join a team before asking"),
  subject: z.string().trim().min(1, "Pick a subject"),
  body: z.string().trim().min(10, "Give your mentor a bit more detail").max(2000),
});

/** Ask-a-mentor: goes to the team's mentor first; other subject mentors see it after 12h. */
export async function askQuestionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = questionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await userClient();
  const { error } = await supabase.from("questions").insert({
    student_id: userId,
    team_id: parsed.data.teamId,
    subject: parsed.data.subject,
    body: parsed.data.body,
  });
  if (error) return { error: "Couldn't send your question. Try again." };
  revalidatePath("/app/mentors");
  return { ok: true };
}

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, "3–24 characters: letters, numbers and underscores");

export async function setUsernameAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = usernameSchema.safeParse(formData.get("username"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await userClient();
  const { error } = await supabase.from("profiles").update({ username: parsed.data }).eq("id", userId);
  if (error) {
    return { error: error.code === "23505" ? "That username's taken. Try another." : "Couldn't save." };
  }
  revalidatePath("/app/portfolio");
  return { ok: true };
}

/** Publish gate (ARCHITECTURE.md §12): only after the project is complete. */
export async function setProjectPublishedAction(projectId: string, published: boolean) {
  const { supabase } = await userClient();
  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .maybeSingle();
  if (project?.status !== "complete") return;
  await supabase.from("project_pages").update({ published }).eq("project_id", projectId);
  revalidatePath("/app/portfolio");
  revalidatePath("/projects");
}

const slotSchema = z.object({
  showcaseId: z.string().uuid(),
  teamId: z.string().uuid(),
  projectId: z.string().uuid(),
  abstract: z
    .string()
    .trim()
    .refine((v) => v.split(/\s+/).filter(Boolean).length <= 150, "Keep the abstract to 150 words"),
});

export async function saveShowcaseSlotAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = slotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase } = await userClient();

  let slidesPath: string | undefined;
  const file = formData.get("slides");
  if (file instanceof File && file.size > 0) {
    if (file.size > 30 * 1024 * 1024) return { error: "Slides can be up to 30 MB" };
    const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-100);
    slidesPath = `${parsed.data.projectId}/showcase-${Date.now()}-${safe}`;
    const { error: upErr } = await supabase.storage
      .from("project-files")
      .upload(slidesPath, file, { contentType: file.type || undefined });
    if (upErr) return { error: "Couldn't upload the slides." };
  }

  const { error } = await supabase
    .from("showcase_slots")
    .update({
      abstract: parsed.data.abstract || null,
      ...(slidesPath ? { slides_path: slidesPath } : {}),
    })
    .eq("showcase_id", parsed.data.showcaseId)
    .eq("team_id", parsed.data.teamId);
  if (error) return { error: "Couldn't save." };
  revalidatePath("/app/showcase");
  return { ok: true };
}

export async function markNotificationsReadAction() {
  const { supabase, userId } = await userClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null);
  revalidatePath("/", "layout");
}
