"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { decideConsentAction, type DecisionState } from "./actions";

export function ConsentDecisionForm({
  token,
  studentDisplayName,
}: {
  token: string;
  studentDisplayName: string;
}) {
  const [state, formAction, pending] = useActionState<DecisionState, FormData>(
    decideConsentAction,
    null,
  );

  if (state?.decided === "approved") {
    return (
      <p className="text-graphite text-sm">
        Approved. {studentDisplayName}&apos;s account is now active — thank you.
      </p>
    );
  }
  if (state?.decided === "declined") {
    return (
      <p className="text-graphite text-sm">
        Declined. {studentDisplayName}&apos;s account and data have been deleted, as
        requested.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      {state?.error && (
        <p className="border-l-2 border-graphite pl-3 text-sm font-medium text-graphite">
          {state.error}
        </p>
      )}
      <div className="flex gap-3">
        <Button
          type="submit"
          name="decision"
          value="approve"
          disabled={pending}
          className="flex-1"
        >
          Approve
        </Button>
        <Button
          type="submit"
          name="decision"
          value="decline"
          variant="outline"
          disabled={pending}
          className="flex-1"
        >
          Decline
        </Button>
      </div>
    </form>
  );
}
