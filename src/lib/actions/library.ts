"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isProjectPath } from "@/lib/upload";
import { fetchGoogleText } from "@/lib/library/google";
import { parseGoogleFile } from "@/lib/library/links";
import { cleanText } from "@/lib/library/text";
import type { FormState } from "@/components/forms/action-form";

/**
 * Everything saved in a project: papers, code and documents. Runs as the
 * signed-in user, so the row rules decide who may do what, and the database
 * itself stamps every version with its author and time.
 */
async function client() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");
  return supabase;
}

const webLink = z
  .string()
  .trim()
  .max(2000, "That link is too long")
  .url("That link doesn't look right")
  .refine((v) => /^https?:\/\//i.test(v), "Links must start with http:// or https://");
const kind = z.enum(["code", "document"]);

// Files ------------------------------------------------------------------------
const fileSchema = z.object({
  projectId: z.string().uuid(),
  kind,
  /** Set when this is a new version of a file already in the project. */
  fileId: z.string().uuid().optional(),
  fileName: z.string().trim().min(1).max(300),
  size: z.number().int().nonnegative(),
  storagePath: z.string(),
  text: z.string().nullable(),
});
export type UploadedFile = z.input<typeof fileSchema>;

/**
 * Records a file the browser has already put in Storage. A file with the name
 * of one that's already there becomes its next version.
 */
export async function saveFileAction(path: string, input: UploadedFile): Promise<FormState> {
  const parsed = fileSchema.safeParse(input);
  if (!parsed.success) return { error: "Couldn't save that file." };
  const f = parsed.data;
  if (!isProjectPath(f.projectId, f.storagePath)) return { error: "Couldn't save that file." };
  const supabase = await client();

  let fileId = f.fileId;
  if (!fileId) {
    const { data: same } = await supabase
      .from("files")
      .select("id")
      .eq("project_id", f.projectId)
      .eq("kind", f.kind)
      .eq("title", f.fileName)
      .is("url", null)
      .limit(1);
    fileId = same?.[0]?.id;
  }
  let created: string | null = null;
  if (!fileId) {
    created = fileId = crypto.randomUUID();
    const { error } = await supabase
      .from("files")
      .insert({ id: created, project_id: f.projectId, kind: f.kind, title: f.fileName });
    if (error) return { error: "Couldn't save the file. Try again." };
  }

  const { error } = await supabase.from("file_versions").insert({
    file_id: fileId,
    storage_path: f.storagePath,
    file_name: f.fileName,
    size_bytes: f.size,
    content_text: f.text === null ? null : cleanText(f.text),
  });
  if (error) {
    if (created) await supabase.from("files").delete().eq("id", created);
    return { error: "Couldn't save the file. Try again." };
  }
  revalidatePath(path, "layout");
  return { ok: true };
}

const linkSchema = z.object({
  projectId: z.string().uuid(),
  kind,
  title: z.string().trim().min(1, "Give it a name").max(300, "Keep the name under 300 characters"),
  url: webLink,
});

const NOT_SHARED =
  "Propel can't read it yet. In Google Docs, choose Share, then \"Anyone with the link\", then press Check for changes.";

export async function addLinkAction(path: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = linkSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { projectId, title, url } = parsed.data;
  const supabase = await client();
  const id = crypto.randomUUID();
  const { error } = await supabase
    .from("files")
    .insert({ id, project_id: projectId, kind: parsed.data.kind, title, url });
  if (error) return { error: "Couldn't add the link. Try again." };

  const google = parseGoogleFile(url);
  let message = "Added.";
  if (google && google.app !== "spreadsheets") {
    const text = await fetchGoogleText(google);
    if (text === null) message = `Added. ${NOT_SHARED}`;
    else await supabase.from("file_versions").insert({ file_id: id, content_text: text });
  }
  revalidatePath(path, "layout");
  return { ok: true, message };
}

/** Reads a linked Google file again and saves what changed under the reader's name. */
export async function checkGoogleFileAction(path: string, fileId: string): Promise<FormState> {
  if (!z.string().uuid().safeParse(fileId).success) return { error: "Couldn't find that file." };
  const supabase = await client();
  const { data: file } = await supabase.from("files").select("url").eq("id", fileId).maybeSingle();
  const google = file?.url ? parseGoogleFile(file.url) : null;
  if (!google) return { error: "Couldn't find that file." };
  const text = await fetchGoogleText(google);
  if (text === null) return { error: NOT_SHARED };

  const { data: last } = await supabase
    .from("file_versions")
    .select("content_text")
    .eq("file_id", fileId)
    .order("created_at", { ascending: false })
    .limit(1);
  if (last?.[0]?.content_text === text) return { ok: true, message: "No changes since the last save." };
  const { error } = await supabase.from("file_versions").insert({ file_id: fileId, content_text: text });
  if (error) return { error: "Couldn't save the changes. Try again." };
  revalidatePath(path, "layout");
  return { ok: true, message: "Changes saved under your name." };
}

export async function deleteFileAction(path: string, fileId: string): Promise<FormState> {
  const supabase = await client();
  const { data: versions } = await supabase
    .from("file_versions")
    .select("storage_path")
    .eq("file_id", fileId);
  const { data: deleted } = await supabase.from("files").delete().eq("id", fileId).select("id");
  if (!deleted?.length) return { error: "Only the person who added it, your mentor or an admin can delete it." };
  const stored = (versions ?? []).flatMap((v) => v.storage_path ?? []);
  if (stored.length) await supabase.storage.from("project-files").remove(stored);
  revalidatePath(path, "layout");
  return { ok: true };
}

// Papers -------------------------------------------------------------------------
const sourceSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().trim().min(1, "Add the title").max(300, "Keep the title under 300 characters"),
  authors: z.string().trim().max(300, "Keep the authors under 300 characters").optional(),
  year: z.string().trim().optional(),
  url: webLink.optional().or(z.literal("")),
  storagePath: z.string().optional(),
});

function apaCitation(authors: string, year: string, title: string, url: string) {
  const a = authors || "Unknown author";
  const y = year ? `(${year})` : "(n.d.)";
  return `${a} ${y}. ${title}.${url ? ` ${url}` : ""}`;
}

export async function addSourceAction(path: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = sourceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { projectId, title, authors = "", year = "", url = "", storagePath } = parsed.data;
  const yearNum = year ? Number(year) : null;
  if (yearNum !== null && (!Number.isInteger(yearNum) || yearNum < 1000 || yearNum > 2100)) {
    return { error: "Year should be four digits" };
  }
  if (storagePath && !isProjectPath(projectId, storagePath)) return { error: "Couldn't upload the PDF." };
  const supabase = await client();
  const { error } = await supabase.from("sources").insert({
    project_id: projectId,
    title,
    authors: authors || null,
    year: yearNum,
    url: url || null,
    citation_apa: apaCitation(authors, year, title, url),
    storage_path: storagePath || null,
  });
  if (error) return { error: "Couldn't add the paper. Try again." };
  revalidatePath(path, "layout");
  return { ok: true };
}

export async function deleteSourceAction(path: string, sourceId: string): Promise<FormState> {
  const supabase = await client();
  const { data: deleted } = await supabase
    .from("sources")
    .delete()
    .eq("id", sourceId)
    .select("storage_path");
  if (!deleted?.length) return { error: "Couldn't remove it. Try again." };
  if (deleted[0].storage_path) {
    await supabase.storage.from("project-files").remove([deleted[0].storage_path]);
  }
  revalidatePath(path, "layout");
  return { ok: true };
}
