"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { reportAction } from "@/lib/actions/team";

/** Report button for questions and answers (DECISIONS.md #3). */
export function ReportButton({
  targetType,
  targetId,
}: {
  targetType: "chat_message" | "question" | "answer";
  targetId: string;
}) {
  const [done, setDone] = useState(false);
  if (done) return <span className="text-pencil text-xs">Reported</span>;
  return (
    <button
      type="button"
      onClick={async () => {
        const reason = window.prompt("What's wrong with this? An admin will review it.");
        if (reason === null) return;
        const res = await reportAction(targetType, targetId, reason);
        if (!res.error) setDone(true);
      }}
      className="text-pencil rounded-full p-1 hover:text-ink"
      aria-label="Report"
    >
      <Flag className="size-3.5" aria-hidden />
    </button>
  );
}
