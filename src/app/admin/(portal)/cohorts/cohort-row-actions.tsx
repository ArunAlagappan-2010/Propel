"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setCohortStatusAction } from "./actions";
import type { Database } from "@/lib/supabase/types";

type CohortStatus = Database["public"]["Enums"]["cohort_status"];

const NEXT: Partial<Record<CohortStatus, { label: string; status: CohortStatus }>> = {
  draft: { label: "Open enrolment", status: "enrolling" },
  enrolling: { label: "Close enrolment", status: "team_building" },
  team_building: { label: "Start cycle", status: "active" },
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
  const next = NEXT[status];
  if (!next) return null;

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => startTransition(() => setCohortStatusAction(cohortId, next.status))}
    >
      {pending ? "Updating…" : next.label}
    </Button>
  );
}
