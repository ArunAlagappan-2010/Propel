"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResendConfirmation } from "@/app/(auth)/resend-confirmation";
import { mentorApplyAction, type ActionState } from "@/app/(auth)/actions";

const LEVELS = [
  { value: "high_school", label: "High school student (completed 1+ cycle)" },
  { value: "college", label: "College student" },
  { value: "graduate", label: "Graduate student" },
  { value: "professional", label: "Professional" },
] as const;

const SUBJECTS = [
  "Biology",
  "Chemistry",
  "Physics",
  "Environmental science",
  "Computer science",
  "Mathematics",
  "Economics",
  "Psychology",
  "History",
  "Writing",
];

export function MentorApplyForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    mentorApplyAction,
    null,
  );

  if (state?.needsEmailConfirmation) {
    return (
      <div className="flex flex-col gap-3 text-center">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">Check your email</h1>
        <p className="text-pencil text-sm">
          We sent a confirmation link to{" "}
          <span className="font-medium break-words text-graphite">{state.values?.email}</span>. Open it to send
          your application to an admin. If it isn&apos;t there in a few minutes, check your spam folder.
        </p>
        <ResendConfirmation email={state.values?.email ?? ""} />
        <Link href="/mentor/login" className={buttonVariants()}>
          Go to mentor log in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">Become a mentor</h1>
        <p className="text-pencil text-sm">
          Help a team of students do real research. An admin reviews every application.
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

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="level">You are a</Label>
        <select
          // A select ignores defaultValue changes after mount, so remount it
          // with the echoed value when the form comes back with an error.
          key={state?.values?.level ?? ""}
          id="level"
          name="level"
          defaultValue={state?.values?.level}
          required
          className="h-8 w-full rounded-control border border-rule bg-transparent px-2.5 text-sm"
        >
          {LEVELS.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-sm font-medium text-ink">Subjects you can mentor</legend>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
          {SUBJECTS.map((s) => (
            <label key={s} className="text-pencil flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="subjects"
                value={s}
                defaultChecked={state?.listValues?.subjects?.includes(s)}
                className="size-4"
              />
              {s}
            </label>
          ))}
        </div>
        {state?.fieldErrors?.subjects && (
          <p className="text-xs text-graphite">{state.fieldErrors.subjects[0]}</p>
        )}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="bio">A little about you</Label>
        <textarea
          id="bio"
          name="bio"
          rows={4}
          defaultValue={state?.values?.bio}
          required
          className="w-full rounded-control border border-rule bg-transparent px-2.5 py-2 text-sm"
          placeholder="What you've studied or worked on, and why you want to mentor."
        />
        {state?.fieldErrors?.bio && (
          <p className="text-xs text-graphite">{state.fieldErrors.bio[0]}</p>
        )}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Submitting…" : "Submit application"}
      </Button>
    </form>
  );
}
