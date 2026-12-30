"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResendConfirmation } from "@/app/(auth)/resend-confirmation";
import { signUpAction, type ActionState } from "../actions";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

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

      <fieldset className="flex flex-col gap-1.5" aria-describedby="dobHint">
        <legend className="mb-1.5 text-sm leading-none font-medium">Date of birth</legend>
        <div className="flex gap-2">
          <div className="flex w-16 flex-col gap-1">
            <Label htmlFor="dobDay" className="text-pencil text-xs font-normal">
              Day
            </Label>
            <Input
              id="dobDay"
              name="dobDay"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={2}
              placeholder="DD"
              autoComplete="bday-day"
              defaultValue={state?.values?.dobDay}
              aria-invalid={state?.fieldErrors?.dateOfBirth ? true : undefined}
              required
            />
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <Label htmlFor="dobMonth" className="text-pencil text-xs font-normal">
              Month
            </Label>
            <select
              // A select ignores defaultValue changes after mount, so remount it
              // with the echoed value when the form comes back with an error.
              key={state?.values?.dobMonth ?? ""}
              id="dobMonth"
              name="dobMonth"
              autoComplete="bday-month"
              defaultValue={state?.values?.dobMonth ?? ""}
              aria-invalid={state?.fieldErrors?.dateOfBirth ? true : undefined}
              required
              // Matches <Input> beside it; `invalid:` greys the empty "Month" choice
              // like a placeholder (the select is required, so empty = :invalid).
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 invalid:text-muted-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_option]:text-foreground"
            >
              <option value="" disabled>
                Month
              </option>
              {MONTHS.map((name, i) => (
                <option key={name} value={String(i + 1)}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex w-20 flex-col gap-1">
            <Label htmlFor="dobYear" className="text-pencil text-xs font-normal">
              Year
            </Label>
            <Input
              id="dobYear"
              name="dobYear"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              placeholder="YYYY"
              autoComplete="bday-year"
              defaultValue={state?.values?.dobYear}
              aria-invalid={state?.fieldErrors?.dateOfBirth ? true : undefined}
              required
            />
          </div>
        </div>
        <p id="dobHint" className="text-pencil text-xs">
          Under 18? We&apos;ll ask for a parent or guardian&apos;s email next.
        </p>
        {state?.fieldErrors?.dateOfBirth && (
          <p className="text-xs text-graphite">{state.fieldErrors.dateOfBirth[0]}</p>
        )}
      </fieldset>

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
