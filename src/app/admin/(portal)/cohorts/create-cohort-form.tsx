"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createCohortAction, type CohortActionState } from "./actions";

export function CreateCohortForm() {
  const [state, formAction, pending] = useActionState<CohortActionState, FormData>(
    createCohortAction,
    null,
  );

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          placeholder="Spring 2027"
          className="w-40"
          defaultValue={state?.values?.name}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="startsOn">Starts on</Label>
        <Input
          id="startsOn"
          name="startsOn"
          type="date"
          defaultValue={state?.values?.startsOn}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="weeks">Weeks</Label>
        <Input
          id="weeks"
          name="weeks"
          type="number"
          defaultValue={state?.values?.weeks ?? 10}
          className="w-20"
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create cohort"}
      </Button>
      {state?.error && <p className="w-full text-sm text-graphite">{state.error}</p>}
      {/* Validation messages were returned but never shown before — a bad
          value just cleared the form with no explanation. */}
      {state?.fieldErrors &&
        Object.values(state.fieldErrors)
          .flat()
          .filter(Boolean)
          .map((msg) => (
            <p key={msg} className="w-full text-sm text-graphite">
              {msg}
            </p>
          ))}
    </form>
  );
}
