"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestParentConsentAction, type ActionState } from "@/app/(auth)/actions";

/** Asks for the parent's email; with `sentTo`, sends it again or to a corrected address. */
export function ParentEmailForm({ sentTo }: { sentTo?: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    requestParentConsentAction,
    null,
  );

  return (
    <form action={formAction} className="mt-2 flex w-full max-w-sm flex-col gap-5">
      {state?.error && (
        <p role="alert" className="border-l-2 border-graphite pl-3 text-sm font-medium text-graphite">
          {state.error}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="parentEmail">Parent or guardian&apos;s email</Label>
        <Input
          id="parentEmail"
          name="parentEmail"
          type="email"
          defaultValue={state?.values?.parentEmail ?? sentTo}
          required
        />
        {state?.fieldErrors?.parentEmail && (
          <p className="text-xs text-graphite">{state.fieldErrors.parentEmail[0]}</p>
        )}
      </div>

      <Button type="submit" variant={sentTo ? "outline" : "default"} disabled={pending} className="self-start">
        {pending ? "Sending…" : sentTo ? "Send the email again" : "Send for approval"}
      </Button>
    </form>
  );
}
