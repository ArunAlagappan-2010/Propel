"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordResetAction, type ResetState } from "./actions";

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState<ResetState, FormData>(
    requestPasswordResetAction,
    null,
  );

  if (state?.sent) {
    return (
      <div className="flex flex-col gap-2 text-center">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">Check your email</h1>
        <p className="text-pencil text-sm">
          If an account exists for that address, we&apos;ve sent a link to reset the
          password.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">Reset your password</h1>
        <p className="text-pencil text-sm">We&apos;ll email you a link to set a new one.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state?.values?.email}
          required
        />
        {state?.fieldErrors?.email && (
          <p className="text-xs text-graphite">{state.fieldErrors.email[0]}</p>
        )}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
