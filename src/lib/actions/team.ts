"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

/**
 * Team-space writes. Every one of these runs as the signed-in user, so
 * Postgres RLS (and the SECURITY DEFINER functions for milestone state) is
 * the real gate; the checks here only shape friendly errors.
 */

export type FormState = { error?: string; ok?: boolean } | null;

async function userClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");
  return { supabase, userId: user.id };
}

function refresh(path: string) {
  revalidatePath(path, "layout");
}

// Chat ---------------------------------------------------------------------
export async function postMessageAction(teamId: string, body: string) {
  const text = body.trim();
  if (!text) return { error: "Write a message first" };
  if (text.length > 2000) return { error: "Keep messages under 2,000 characters" };
  const { supabase, userId } = await userClient();
  const { error } = await supabase
    .from("chat_messages")
    .insert({ team_id: teamId, author_id: userId, body: text });
  return error ? { error: "Couldn't send. Try again." } : { ok: true };
}

export async function reportAction(
  targetType: Database["public"]["Enums"]["report_target"],
  targetId: string,
  reason: string,
) {
  const { supabase, userId } = await userClient();
  const { error } = await supabase.from("reports").insert({
    reporter_id: userId,
    target_type: targetType,
    target_id: targetId,
    reason: reason.trim() || null,
  });
  return error ? { error: "Couldn't send the report. Try again." } : { ok: true };
}

// Board ----------------------------------------------------------------------
const taskSchema = z.object({
  milestoneId: z.string().uuid("Pick a milestone"),
  title: z.string().trim().min(1, "Name the task").max(200),
  ownerId: z.string().uuid().optional().or(z.literal("")),
  dueOn: z.string().optional().or(z.literal("")),
});

export async function addTaskAction(path: string, _prev: FormState, formData: FormData) {
  const parsed = taskSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase } = await userClient();
  const { error } = await supabase.from("tasks").insert({
    milestone_id: parsed.data.milestoneId,
    title: parsed.data.title,
    owner_id: parsed.data.ownerId || null,
    due_on: parsed.data.dueOn || null,
  });
  if (error) return { error: "Couldn't add the task." };
  refresh(path);
  return { ok: true };
}

export async function moveTaskAction(
  path: string,
  taskId: string,
  column: Database["public"]["Enums"]["task_column"],
) {
  const { supabase } = await userClient();
  await supabase.from("tasks").update({ column }).eq("id", taskId);
  refresh(path);
}

export async function deleteTaskAction(path: string, taskId: string) {
  const { supabase } = await userClient();
  await supabase.from("tasks").delete().eq("id", taskId);
  refresh(path);
}

// Milestones -----------------------------------------------------------------
export async function submitMilestoneAction(path: string, milestoneId: string) {
  const { supabase } = await userClient();
  await supabase.rpc("submit_milestone", { p_milestone: milestoneId });
  refresh(path);
}

export async function decideMilestoneAction(path: string, _prev: FormState, formData: FormData) {
  const milestoneId = String(formData.get("milestoneId") ?? "");
  const decision = formData.get("decision") === "approved" ? "approved" : "changes_requested";
  const comments = String(formData.get("comments") ?? "");
  if (decision === "changes_requested" && !comments.trim()) {
    return { error: "Say what needs to change so the team can fix it" };
  }
  const { supabase } = await userClient();
  const { error } = await supabase.rpc("decide_milestone", {
    p_milestone: milestoneId,
    p_decision: decision,
    p_comments: comments,
  });
  if (error) return { error: error.message };
  refresh(path);
  revalidatePath("/mentor/reviews");
  return { ok: true };
}

export async function completeProjectAction(path: string, projectId: string) {
  const { supabase } = await userClient();
  await supabase.rpc("complete_project", { p_project: projectId });
  refresh(path);
  revalidatePath("/admin/showcases");
}

// Project question -------------------------------------------------------------
export async function updateProjectAction(path: string, _prev: FormState, formData: FormData) {
  const projectId = String(formData.get("projectId") ?? "");
  const question = String(formData.get("question") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  if (question.length > 300) return { error: "Keep the question under 300 characters" };
  const { supabase } = await userClient();
  const { error } = await supabase
    .from("projects")
    .update({ question: question || null, summary: summary || null })
    .eq("id", projectId);
  if (error) return { error: "Couldn't save." };
  refresh(path);
  return { ok: true };
}

// Notes ------------------------------------------------------------------------
export async function saveNotesAction(projectId: string, text: string) {
  const { supabase } = await userClient();
  const { error } = await supabase
    .from("notes")
    .upsert({ project_id: projectId, content: { text, saved_at: new Date().toISOString() } });
  return error ? { error: "Couldn't save your notes." } : { ok: true };
}

// Sources ----------------------------------------------------------------------
const sourceSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().trim().min(1, "Add the title").max(300),
  authors: z.string().trim().max(300).optional(),
  year: z.string().trim().optional(),
  url: z
    .string()
    .trim()
    .url("That link doesn't look right")
    .refine((v) => /^https?:\/\//i.test(v), "Links must start with http:// or https://")
    .optional()
    .or(z.literal("")),
});

function apaCitation(authors: string, year: string, title: string, url: string) {
  const a = authors || "Unknown author";
  const y = year ? `(${year})` : "(n.d.)";
  return `${a} ${y}. ${title}.${url ? ` ${url}` : ""}`;
}

export async function addSourceAction(path: string, _prev: FormState, formData: FormData) {
  const parsed = sourceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { projectId, title, authors = "", year = "", url = "" } = parsed.data;
  const yearNum = year ? Number(year) : null;
  if (yearNum !== null && (!Number.isInteger(yearNum) || yearNum < 1000 || yearNum > 2100)) {
    return { error: "Year should be four digits" };
  }
  const { supabase } = await userClient();
  const { error } = await supabase.from("sources").insert({
    project_id: projectId,
    title,
    authors: authors || null,
    year: yearNum,
    url: url || null,
    citation_apa: apaCitation(authors, year, title, url),
  });
  if (error) return { error: "Couldn't add the source." };
  refresh(path);
  return { ok: true };
}

export async function deleteSourceAction(path: string, sourceId: string) {
  const { supabase } = await userClient();
  await supabase.from("sources").delete().eq("id", sourceId);
  refresh(path);
}

// Files ----------------------------------------------------------------------
const MAX_FILE_BYTES = 20 * 1024 * 1024;

export async function uploadFileAction(path: string, _prev: FormState, formData: FormData) {
  const projectId = String(formData.get("projectId") ?? "");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file first" };
  if (file.size > MAX_FILE_BYTES) return { error: "Files can be up to 20 MB" };
  const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(-120);
  const storagePath = `${projectId}/${Date.now()}-${safeName}`;
  const { supabase } = await userClient();
  const { error: upErr } = await supabase.storage
    .from("project-files")
    .upload(storagePath, file, { contentType: file.type || undefined });
  if (upErr) return { error: "Upload failed. Try again." };
  const { error } = await supabase
    .from("files")
    .insert({ project_id: projectId, storage_path: storagePath });
  if (error) return { error: "Uploaded, but couldn't record it." };
  refresh(path);
  return { ok: true };
}

export async function deleteFileAction(path: string, fileId: string, storagePath: string) {
  const { supabase } = await userClient();
  await supabase.storage.from("project-files").remove([storagePath]);
  await supabase.from("files").delete().eq("id", fileId);
  refresh(path);
}

// Check-ins and progress updates ---------------------------------------------
const checkInSchema = z.object({
  teamId: z.string().uuid(),
  scheduledAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Pick a date and time"),
  meetingUrl: z
    .string()
    .trim()
    .refine((v) => !v || /^https:\/\/meet\.google\.com\//.test(v), "Use a Google Meet link")
    .optional(),
  tzOffset: z.coerce.number().optional(),
});

export async function scheduleCheckInAction(path: string, _prev: FormState, formData: FormData) {
  const parsed = checkInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  // datetime-local has no zone; the form sends the browser's offset with it.
  const local = new Date(parsed.data.scheduledAt + "Z");
  const at = new Date(local.getTime() + (parsed.data.tzOffset ?? 0) * 60_000);
  const { supabase } = await userClient();
  const { error } = await supabase.from("check_ins").insert({
    team_id: parsed.data.teamId,
    scheduled_at: at.toISOString(),
    meeting_url: parsed.data.meetingUrl || null,
  });
  if (error) return { error: "Couldn't schedule the check-in." };
  refresh(path);
  return { ok: true };
}

const progressSchema = z.object({
  checkInId: z.string().uuid(),
  did: z.string().trim().min(1, "Say what you did").max(500),
  next: z.string().trim().min(1, "Say what's next").max(500),
  stuck: z.string().trim().max(500).optional(),
});

export async function postProgressAction(path: string, _prev: FormState, formData: FormData) {
  const parsed = progressSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await userClient();
  const { data: existing } = await supabase
    .from("progress_updates")
    .select("id")
    .eq("check_in_id", parsed.data.checkInId)
    .eq("student_id", userId)
    .maybeSingle();
  const row = {
    did: parsed.data.did,
    next: parsed.data.next,
    stuck: parsed.data.stuck || null,
  };
  const { error } = existing
    ? await supabase.from("progress_updates").update(row).eq("id", existing.id)
    : await supabase
        .from("progress_updates")
        .insert({ ...row, check_in_id: parsed.data.checkInId, student_id: userId });
  if (error) return { error: "Couldn't post your update." };
  refresh(path);
  return { ok: true };
}
