"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { resendConfirmationAction, type ResendState } from "./actions";

/** "Send it again" for the confirmation email, with its own result message. */
export function ResendConfirmation({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState<ResendState, FormData>(resendConfirmationAction, null);
  if (state?.sent) {
    return (
      <p role="status" className="text-pencil text-center text-sm">
        If that account still needs confirming, a new link is on its way.
      </p>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="email" value={email} />
      <Button type="submit" variant="outline" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send the confirmation again"}
      </Button>
      {state?.error && (
        <p role="alert" className="text-center text-sm text-graphite">
          {state.error}
        </p>
      )}
    </form>
  );
}
