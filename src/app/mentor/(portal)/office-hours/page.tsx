import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireMentor } from "@/lib/auth/session";
import { createOfficeHoursAction, deleteOfficeHoursAction } from "@/lib/actions/mentor";
import { ActionForm, Field, inputClass } from "@/components/forms/action-form";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";
import { TzOffsetInput } from "@/components/team/tz-offset-input";
import { Button } from "@/components/ui/button";
import { requestNow } from "@/lib/time";

export const metadata: Metadata = { title: "Office hours — Propel" };

export default async function OfficeHoursPage() {
  const viewer = await requireMentor();
  const supabase = await createClient();
  const [{ data: cohorts }, { data: hours }] = await Promise.all([
    supabase.from("cohorts").select("id, name, status").in("status", ["enrolling", "team_building", "active", "showcase"]),
    supabase
      .from("office_hours")
      .select("id, starts_at, meeting_url, cohorts(name)")
      .eq("mentor_id", viewer.id)
      .gte("starts_at", new Date(requestNow() - 3_600_000).toISOString())
      .order("starts_at"),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader title="Office hours" />
      <Panel title="Add office hours">
        {cohorts?.length ? (
          <ActionForm action={createOfficeHoursAction} submitLabel="Add" successMessage="Added">
            <TzOffsetInput />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Cohort" htmlFor="oh-cohort">
                <select id="oh-cohort" name="cohortId" className={inputClass}>
                  {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="First session" htmlFor="oh-start">
                <input id="oh-start" name="startsAt" type="datetime-local" required className={inputClass} />
              </Field>
              <Field label="Google Meet link" htmlFor="oh-url">
                <input id="oh-url" name="meetingUrl" type="url" required placeholder="https://meet.google.com/…" className={inputClass} />
              </Field>
              <Field label="Repeat weekly for" htmlFor="oh-weeks">
                <select id="oh-weeks" name="weeks" defaultValue="4" className={inputClass}>
                  {[1, 2, 4, 6, 8, 10].map((n) => <option key={n} value={n}>{n} week{n > 1 ? "s" : ""}</option>)}
                </select>
              </Field>
            </div>
          </ActionForm>
        ) : (
          <EmptyState>No cohort is running right now.</EmptyState>
        )}
      </Panel>
      <ul className="divide-y divide-rule rounded-panel border border-rule bg-sheet">
        {(hours ?? []).map((h) => (
          <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <span className="text-graphite">
              {new Date(h.starts_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
              <span className="text-pencil"> · {h.cohorts?.name}</span>
            </span>
            <form action={deleteOfficeHoursAction.bind(null, h.id)}>
              <Button type="submit" size="sm" variant="ghost">Cancel</Button>
            </form>
          </li>
        ))}
        {!hours?.length && <li className="text-pencil p-4 text-sm">No upcoming office hours.</li>}
      </ul>
    </div>
  );
}
