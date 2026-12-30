"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResendConfirmation } from "@/app/(auth)/resend-confirmation";
import { logInAction, type ActionState } from "../actions";

export function LoginForm({
  title = "Log in",
  subtitle = "Welcome back to your team.",
  notice,
}: {
  title?: string;
  subtitle?: string;
  notice?: string;
} = {}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    logInAction,
    null,
  );

  return (
    <div className="flex flex-col gap-5">
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">{title}</h1>
        <p className="text-pencil text-sm">{subtitle}</p>
      </div>

      {notice && !state && (
        <p role="status" className="border-l-2 border-highlighter pl-3 text-sm text-graphite">
          {notice}
        </p>
      )}
      {state?.error && (
        <p role="alert" className="border-l-2 border-graphite pl-3 text-sm font-medium text-graphite">
          {state.error}
        </p>
      )}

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

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/reset-password" className="text-pencil text-xs underline underline-offset-2">
            Forgot it?
          </Link>
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>

      <p className="text-pencil text-center text-sm">
        New to Propel?{" "}
        <Link href="/signup" className="text-ink underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </form>
      {state?.unconfirmed && <ResendConfirmation email={state.values?.email ?? ""} />}
    </div>
  );
}
