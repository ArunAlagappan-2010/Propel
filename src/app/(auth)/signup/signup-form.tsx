"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResendConfirmation } from "@/app/(auth)/resend-confirmation";
import { signUpAction, type ActionState } from "../actions";

export function SignupForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    signUpAction,
    null,
  );

  if (state?.needsEmailConfirmation) {
    return (
      <div className="flex flex-col gap-3 text-center">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">Check your email</h1>
        <p className="text-pencil text-sm">
          We sent a confirmation link to{" "}
          <span className="font-medium break-words text-graphite">{state.values?.email}</span>. Open it to
          finish signing up. If it isn&apos;t there in a few minutes, check your spam folder. Already have an
          account? Log in instead.
        </p>
        <ResendConfirmation email={state.values?.email ?? ""} />
        <Link href="/login" className={buttonVariants({ className: "mt-2" })}>
          Go to log in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">Join Propel</h1>
        <p className="text-pencil text-sm">
          Do real research with a team. Free, always.
        </p>
      </div>

      {state?.error && (
        <p className="border-l-2 border-graphite pl-3 text-sm font-medium text-graphite">
          {state.error}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="displayName">Your name</Label>
        <Input
          id="displayName"
          name="displayName"
          autoComplete="name"
          defaultValue={state?.values?.displayName}
          required
        />
        {state?.fieldErrors?.displayName && (
          <p className="text-xs text-graphite">{state.fieldErrors.displayName[0]}</p>
        )}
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

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
        />
        {state?.fieldErrors?.password && (
          <p className="text-xs text-graphite">{state.fieldErrors.password[0]}</p>
        )}
      </div>

      <Button type="submit" disabled={pending} className="mt-1">
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-pencil text-center text-sm">
        Already have an account?{" "}
        <Link href="/login" className="text-ink underline underline-offset-2">
          Log in
        </Link>
      </p>
    </form>
  );
}
