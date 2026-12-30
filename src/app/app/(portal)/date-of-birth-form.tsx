"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/app/(auth)/actions";
import { saveDateOfBirthAction } from "./actions";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function DateOfBirthForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    saveDateOfBirthAction,
    null,
  );

  return (
    <form action={formAction} className="mt-2 flex w-full max-w-sm flex-col gap-5">
      {state?.error && (
        <p role="alert" className="border-l-2 border-graphite pl-3 text-sm font-medium text-graphite">
          {state.error}
        </p>
      )}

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
          Check it before you continue. It can&apos;t be changed later.
        </p>
        {state?.fieldErrors?.dateOfBirth && (
          <p className="text-xs text-graphite">{state.fieldErrors.dateOfBirth[0]}</p>
        )}
      </fieldset>

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
