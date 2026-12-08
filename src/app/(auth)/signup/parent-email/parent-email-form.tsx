"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestParentConsentAction, type ActionState } from "../../actions";

export function ParentEmailForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    requestParentConsentAction,
    null,
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">
          One more thing before you start
        </h1>
        <p className="text-pencil text-sm">
          Because you&apos;re under 18, a parent or guardian needs to approve your account
          before it&apos;s active. We&apos;ll email them what Propel is and what data we collect
          — they can approve or decline from there.
        </p>
      </div>

      {state?.error && (
        <p className="border-l-2 border-graphite pl-3 text-sm font-medium text-graphite">
          {state.error}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="parentEmail">Parent or guardian&apos;s email</Label>
        <Input
          id="parentEmail"
          name="parentEmail"
          type="email"
          defaultValue={state?.values?.parentEmail}
          required
        />
        {state?.fieldErrors?.parentEmail && (
          <p className="text-xs text-graphite">{state.fieldErrors.parentEmail[0]}</p>
        )}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send for approval"}
      </Button>
    </form>
  );
}
