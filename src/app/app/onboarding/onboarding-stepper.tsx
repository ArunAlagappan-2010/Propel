"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  saveAboutYouAction,
  saveInterestsAction,
  saveHowYouWorkAction,
  saveGoalAndFinishAction,
  type StepState,
} from "./actions";
import {
  TIMEZONES,
  SUBJECTS,
  DAYS,
  TIMES_OF_DAY,
  TEAM_ROLES,
  GOALS,
} from "@/lib/validation/onboarding";

const STEP_LABELS = ["About you", "Interests", "How you work", "Your goal"];

function Progress({ step }: { step: number }) {
  return (
    <ol className="mb-8 flex items-center gap-2">
      {STEP_LABELS.map((label, i) => {
        const n = i + 1;
        const state = n < step ? "done" : n === step ? "current" : "upcoming";
        return (
          <li key={label} className="flex flex-1 flex-col items-center gap-1.5">
            <span
              className={
                state === "done"
                  ? "flex size-6 items-center justify-center rounded-full bg-ink text-[11px] text-paper"
                  : state === "current"
                    ? "flex size-6 items-center justify-center rounded-full bg-highlighter text-[11px] text-highlighter-ink"
                    : "flex size-6 items-center justify-center rounded-full border-2 border-rule text-[11px] text-pencil"
              }
            >
              {state === "done" ? "✓" : n}
            </span>
            <span
              className={
                state === "upcoming"
                  ? "text-pencil text-center text-xs"
                  : "text-center text-xs font-medium text-graphite"
              }
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="text-xs text-graphite">{messages[0]}</p>;
}

export function OnboardingStepper() {
  const [aboutState, aboutAction, aboutPending] = useActionState<StepState, FormData>(
    saveAboutYouAction,
    null,
  );
  const [interestsState, interestsAction, interestsPending] = useActionState<
    StepState,
    FormData
  >(saveInterestsAction, null);
  const [workState, workAction, workPending] = useActionState<StepState, FormData>(
    saveHowYouWorkAction,
    null,
  );
  const [goalState, goalAction, goalPending] = useActionState<StepState, FormData>(
    saveGoalAndFinishAction,
    null,
  );

  // Each screen's own action result tells us whether it's done — no need to
  // track the current step separately, which would risk going stale.
  let step = 1;
  if (aboutState?.saved) step = 2;
  if (interestsState?.saved) step = 3;
  if (workState?.saved) step = 4;

  return (
    <div className="mx-auto w-full max-w-lg">
      <Progress step={step} />

      {step === 1 && (
        <form action={aboutAction} className="flex flex-col gap-5">
          <h1 className="font-display text-lg font-bold text-ink">About you</h1>
          {aboutState?.error && (
            <p className="border-l-2 border-graphite pl-3 text-sm text-graphite">
              {aboutState.error}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="schoolLevel">School level</Label>
            <select
              // Selects ignore defaultValue changes after mount, so remount
              // with the echoed value when the step comes back with an error.
              key={aboutState?.values?.schoolLevel ?? ""}
              id="schoolLevel"
              name="schoolLevel"
              defaultValue={aboutState?.values?.schoolLevel}
              required
              className="h-8 rounded-control border border-rule bg-transparent px-2.5 text-sm"
            >
              <option value="middle">Middle school</option>
              <option value="high">High school</option>
              <option value="college">College</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="schoolName">School name (optional)</Label>
            <Input
              id="schoolName"
              name="schoolName"
              defaultValue={aboutState?.values?.schoolName}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="timezone">Country / time zone</Label>
            <select
              key={aboutState?.values?.timezone ?? ""}
              id="timezone"
              name="timezone"
              required
              defaultValue={aboutState?.values?.timezone ?? "Asia/Kolkata"}
              className="h-8 rounded-control border border-rule bg-transparent px-2.5 text-sm"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
            <FieldError messages={aboutState?.fieldErrors?.timezone} />
          </div>
          <Button type="submit" disabled={aboutPending}>
            {aboutPending ? "Saving…" : "Continue"}
          </Button>
        </form>
      )}

      {step === 2 && (
        <form action={interestsAction} className="flex flex-col gap-5">
          <h1 className="font-display text-lg font-bold text-ink">Interests</h1>
          {interestsState?.error && (
            <p className="border-l-2 border-graphite pl-3 text-sm text-graphite">
              {interestsState.error}
            </p>
          )}
          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-sm font-medium text-ink">
              Subjects you&apos;re into
            </legend>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {SUBJECTS.map((s) => (
                <label key={s} className="text-pencil flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="subjects"
                    value={s}
                    defaultChecked={interestsState?.listValues?.subjects?.includes(s)}
                    className="size-4"
                  />
                  {s}
                </label>
              ))}
            </div>
            <FieldError messages={interestsState?.fieldErrors?.subjects} />
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="curiosity">One thing you&apos;re curious about</Label>
            <textarea
              id="curiosity"
              name="curiosity"
              rows={3}
              defaultValue={interestsState?.values?.curiosity}
              required
              className="w-full rounded-control border border-rule bg-transparent px-2.5 py-2 text-sm"
            />
            <FieldError messages={interestsState?.fieldErrors?.curiosity} />
          </div>
          <Button type="submit" disabled={interestsPending}>
            {interestsPending ? "Saving…" : "Continue"}
          </Button>
        </form>
      )}

      {step === 3 && (
        <form action={workAction} className="flex flex-col gap-5">
          <h1 className="font-display text-lg font-bold text-ink">How you work</h1>
          {workState?.error && (
            <p className="border-l-2 border-graphite pl-3 text-sm text-graphite">
              {workState.error}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hoursPerWeek">Hours per week you can give</Label>
            <Input
              id="hoursPerWeek"
              name="hoursPerWeek"
              type="number"
              min={1}
              max={40}
              defaultValue={workState?.values?.hoursPerWeek}
              required
            />
            <FieldError messages={workState?.fieldErrors?.hoursPerWeek} />
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-sm font-medium text-ink">
              Times you&apos;re usually free
            </legend>
            <div className="overflow-x-auto">
              <table className="text-pencil w-full text-sm">
                <thead>
                  <tr>
                    <th className="w-16" />
                    {DAYS.map((d) => (
                      <th key={d} className="pb-1 font-normal">
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TIMES_OF_DAY.map((t) => (
                    <tr key={t}>
                      <td className="py-1 pr-2 text-xs">{t}</td>
                      {DAYS.map((d) => (
                        <td key={d} className="py-1 text-center">
                          <input
                            type="checkbox"
                            name="freeSlots"
                            value={`${d}-${t}`}
                            defaultChecked={workState?.listValues?.freeSlots?.includes(
                              `${d}-${t}`,
                            )}
                            aria-label={`${d} ${t}`}
                            className="size-4"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <FieldError messages={workState?.fieldErrors?.freeSlots} />
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="preferredRole">Role you&apos;d lean toward</Label>
            <select
              key={workState?.values?.preferredRole ?? ""}
              id="preferredRole"
              name="preferredRole"
              defaultValue={workState?.values?.preferredRole}
              required
              className="h-8 rounded-control border border-rule bg-transparent px-2.5 text-sm"
            >
              {TEAM_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={workPending}>
            {workPending ? "Saving…" : "Continue"}
          </Button>
        </form>
      )}

      {step === 4 && (
        <form action={goalAction} className="flex flex-col gap-5">
          <h1 className="font-display text-lg font-bold text-ink">Your goal</h1>
          <p className="text-pencil text-sm">What do you want to leave with?</p>
          {goalState?.error && (
            <p className="border-l-2 border-graphite pl-3 text-sm text-graphite">
              {goalState.error}
            </p>
          )}
          <div className="flex flex-col gap-2">
            {GOALS.map((g) => (
              <label
                key={g.value}
                className="flex items-center gap-2 rounded-control border border-rule px-3 py-2 text-sm text-graphite"
              >
                <input
                  type="radio"
                  name="goal"
                  value={g.value}
                  defaultChecked={goalState?.values?.goal === g.value}
                  required
                  className="size-4"
                />
                {g.label}
              </label>
            ))}
          </div>
          <FieldError messages={goalState?.fieldErrors?.goal} />
          <Button type="submit" disabled={goalPending}>
            {goalPending ? "Finishing…" : "Done"}
          </Button>
        </form>
      )}
    </div>
  );
}
