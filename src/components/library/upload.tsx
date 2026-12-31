"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveFileAction } from "@/lib/actions/library";
import { extractText } from "@/lib/library/extract";
import { createClient } from "@/lib/supabase/client";
import { storagePathFor } from "@/lib/upload";

const MAX_MB = 20;

/**
 * A button that uploads files into a project. Each goes straight from the
 * browser to Storage, then its record and readable text are saved. With
 * `fileId`, the one file chosen becomes that file's next version.
 */
export function UploadButton({
  path,
  projectId,
  kind,
  fileId,
  label,
  size,
}: {
  path: string;
  projectId: string;
  kind: "code" | "document";
  fileId?: string;
  label: string;
  size?: "xs" | "default";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(0);

  async function upload(file: File, at: number): Promise<string | null> {
    if (file.size === 0) return `${file.name} is empty.`;
    if (file.size > MAX_MB * 1024 * 1024) return `${file.name} is over ${MAX_MB} MB.`;
    const storage = createClient().storage.from("project-files");
    const storagePath = storagePathFor(projectId, file.name, at);
    const text = await extractText(file);
    const { error } = await storage.upload(storagePath, file, { contentType: file.type || undefined });
    if (error) return `${file.name} didn't upload. Try again.`;
    const result = await saveFileAction(path, {
      projectId, kind, fileId, storagePath, text, fileName: file.name, size: file.size,
    });
    if (!result?.error) return null;
    await storage.remove([storagePath]);
    return `${file.name}: ${result.error}`;
  }

  async function uploadAll(files: File[]) {
    setErrors([]);
    setSaved(0);
    const failed: string[] = [];
    const started = Date.now();
    for (const [i, file] of files.entries()) {
      setBusy(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : "Uploading…");
      try {
        const error = await upload(file, started + i);
        if (error) failed.push(error);
      } catch {
        failed.push(`${file.name} didn't upload. Try again.`);
      }
    }
    setErrors(failed);
    setSaved(files.length - failed.length);
    setBusy(null);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button type="button" variant="outline" size={size} disabled={busy !== null} onClick={() => input.current?.click()}>
        <Upload aria-hidden />
        {busy ?? label}
      </Button>
      <input
        ref={input}
        type="file"
        multiple={!fileId}
        hidden
        aria-label={label}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void uploadAll(files);
        }}
      />
      <div aria-live="polite" className="text-xs empty:-ms-3">
        {errors.map((e) => (
          <p key={e} className="text-destructive">{e}</p>
        ))}
        {!errors.length && saved > 0 && <p className="text-pencil">{saved === 1 ? "Saved." : `${saved} files saved.`}</p>}
      </div>
    </div>
  );
}
