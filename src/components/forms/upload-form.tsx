"use client";

import { ActionForm, type FormState } from "./action-form";
import { createClient } from "@/lib/supabase/client";
import { storagePathFor } from "@/lib/upload";

/**
 * A form with one file field. The file goes from the browser straight to
 * Storage (its own rules check the team), because requests to the server are
 * limited to a few MB. The action then only gets the stored path, in
 * `storagePath`.
 */
export function UploadForm({
  action,
  projectId,
  fileField,
  maxMb,
  pathPrefix,
  required = false,
  ...props
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  projectId: string;
  fileField: string;
  maxMb: number;
  pathPrefix?: string;
  required?: boolean;
} & Omit<React.ComponentProps<typeof ActionForm>, "action">) {
  async function uploadThenSave(prev: FormState, formData: FormData): Promise<FormState> {
    const file = formData.get(fileField);
    formData.delete(fileField);
    if (!(file instanceof File) || file.size === 0) {
      return required ? { error: "Choose a file first" } : action(prev, formData);
    }
    if (file.size > maxMb * 1024 * 1024) return { error: `Files can be up to ${maxMb} MB` };

    const storage = createClient().storage.from("project-files");
    const path = storagePathFor(projectId, file.name, Date.now(), pathPrefix);
    const { error } = await storage.upload(path, file, { contentType: file.type || undefined });
    if (error) return { error: "Upload failed. Try again." };

    formData.set("storagePath", path);
    const result = await action(prev, formData);
    if (result?.error) await storage.remove([path]);
    return result;
  }
  return <ActionForm action={uploadThenSave} {...props} />;
}
