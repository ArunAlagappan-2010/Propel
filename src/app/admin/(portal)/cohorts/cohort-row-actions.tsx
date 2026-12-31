"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { setCohortStatusAction } from "./actions";
import type { Database } from "@/lib/supabase/types";

type CohortStatus = Database["public"]["Enums"]["cohort_status"];

const NEXT: Partial<Record<CohortStatus, { label: string; status: CohortStatus }>> = {
  draft: { label: "Open enrolment", status: "enrolling" },
  enrolling: { label: "Close enrolment", status: "team_building" },
  active: { label: "Start Showcase", status: "showcase" },
  showcase: { label: "Mark completed", status: "completed" },
};

export function CohortRowActions({
  cohortId,
  status,
}: {
  cohortId: string;
  status: CohortStatus;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Confirming the teams there is what starts the cohort.
  if (status === "team_building") {
    return (
      <Link
        href={`/admin/team-builder?cohort=${cohortId}`}
        className={buttonVariants({ size: "sm", variant: "outline" })}
      >
        Build teams
      </Link>
    );
  }
  const next = NEXT[status];
  if (!next) return null;

  return (
    <div className="flex items-center gap-3">
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => setError((await setCohortStatusAction(cohortId, next.status)).error ?? null))
        }
      >
        {pending ? "Updating…" : next.label}
      </Button>
    </div>
  );
}
