"use client";

import { useEffect, useRef, useState } from "react";
import { saveNotesAction } from "@/lib/actions/team";

/** Shared team notes. Saves a second after you stop typing. */
export function NotesEditor({ projectId, initial }: { projectId: string; initial: string }) {
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setStatus("saving");
      const res = await saveNotesAction(projectId, text);
      setStatus(res.error ? "error" : "saved");
    }, 1000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [text, projectId]);

  return (
    <div className="space-y-2">
      <label htmlFor="team-notes" className="sr-only">
        Team notes
      </label>
      <textarea
        id="team-notes"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={18}
        placeholder="Plans, findings, drafts. Everyone on the team can edit this."
        className="w-full rounded-panel border border-rule bg-paper p-4 text-sm leading-6 text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlighter"
      />
      <p aria-live="polite" className="text-pencil text-xs">
        {status === "saving" && "Saving…"}
        {status === "saved" && "Saved"}
        {status === "error" && <span className="text-destructive">Couldn&apos;t save. Keep this tab open and try again.</span>}
      </p>
    </div>
  );
}
