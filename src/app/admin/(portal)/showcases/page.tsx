import Link from "next/link";
import type { Metadata } from "next";
import { ArrowDown, ArrowUp } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import {
  adminCompleteProjectAction,
  adminSetPublishedAction,
  moveSlotAction,
  saveShowcaseAction,
} from "@/lib/actions/admin";
import { ActionForm, Field, inputClass } from "@/components/forms/action-form";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";
import { TzOffsetInput } from "@/components/team/tz-offset-input";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Showcases — Propel admin" };

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default async function ShowcasesPage(props: PageProps<"/admin/showcases">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const supabase = await createClient();
  const { data: cohorts } = await supabase
    .from("cohorts")
    .select("id, name, status")
    .in("status", ["active", "showcase", "completed"])
    .order("starts_on", { ascending: false });
  const cohortId = typeof sp.cohort === "string" ? sp.cohort : cohorts?.[0]?.id;
  const cohort = cohorts?.find((c) => c.id === cohortId);

  if (!cohort) {
    return (
      <div>
        <PageHeader title="Showcases" />
        <EmptyState>Showcase Day can be scheduled once a cohort is active.</EmptyState>
      </div>
    );
  }

  const { data: showcase } = await supabase
    .from("showcases")
    .select("id, starts_at, meeting_url, recording_url")
    .eq("cohort_id", cohort.id)
    .maybeSingle();
  const { data: slots } = showcase
    ? await supabase.from("showcase_slots").select("team_id, position, abstract, slides_path, teams(name)").eq("showcase_id", showcase.id).order("position")
    : { data: [] };
  const { data: teams } = await supabase.from("teams").select("id, name").eq("cohort_id", cohort.id);
  const { data: projects } = teams?.length
    ? await supabase.from("projects").select("id, team_id, status, question, project_pages(slug, published)").in("team_id", teams.map((t) => t.id))
    : { data: [] };
  const teamName = new Map((teams ?? []).map((t) => [t.id, t.name]));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Showcases"
        action={
          <form className="flex gap-2">
            <label htmlFor="sc-cohort" className="sr-only">Cohort</label>
            <select id="sc-cohort" name="cohort" defaultValue={cohort.id} className={inputClass}>
              {cohorts!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Button type="submit" variant="outline">Open</Button>
          </form>
        }
      />

      <Panel title={showcase ? "Showcase Day" : "Schedule Showcase Day"}>
        <ActionForm action={saveShowcaseAction} submitLabel={showcase ? "Save" : "Schedule"} successMessage="Saved">
          <input type="hidden" name="cohortId" value={cohort.id} />
          <TzOffsetInput />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Starts" htmlFor="sc-start">
              <input id="sc-start" name="startsAt" type="datetime-local" defaultValue={toLocalInput(showcase?.starts_at ?? null)} className={inputClass} />
            </Field>
            <Field label="Google Meet link" htmlFor="sc-url">
              <input id="sc-url" name="meetingUrl" type="url" defaultValue={showcase?.meeting_url ?? ""} className={inputClass} />
            </Field>
            <Field label="Recording link" htmlFor="sc-rec" hint="Add after the day; it goes on project pages.">
              <input id="sc-rec" name="recordingUrl" type="url" defaultValue={showcase?.recording_url ?? ""} className={inputClass} />
            </Field>
          </div>
        </ActionForm>
      </Panel>

      {showcase && (
        <Panel title="Run order">
          <ol className="divide-y divide-rule">
            {(slots ?? []).map((s, i) => (
              <li key={s.team_id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="text-sm text-ink">{i + 1}. {s.teams?.name}</p>
                  <p className="text-pencil text-xs">
                    {s.abstract ? "Abstract in" : "No abstract yet"} · {s.slides_path ? "slides in" : "no slides yet"}
                  </p>
                </div>
                <div className="flex gap-1">
                  <form action={moveSlotAction.bind(null, showcase.id, s.team_id, -1)}>
                    <Button type="submit" size="icon-sm" variant="ghost" aria-label={`Move ${s.teams?.name} earlier`} disabled={i === 0}><ArrowUp aria-hidden /></Button>
                  </form>
                  <form action={moveSlotAction.bind(null, showcase.id, s.team_id, 1)}>
                    <Button type="submit" size="icon-sm" variant="ghost" aria-label={`Move ${s.teams?.name} later`} disabled={i === (slots?.length ?? 0) - 1}><ArrowDown aria-hidden /></Button>
                  </form>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      )}

      <Panel title="Projects and pages">
        <ul className="divide-y divide-rule">
          {(projects ?? []).map((p) => {
            const page = p.project_pages;
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-ink">{teamName.get(p.team_id)}</p>
                  <p className="text-pencil truncate text-xs">{p.question ?? "No question yet"} · {p.status}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {p.status !== "complete" ? (
                    <form action={adminCompleteProjectAction.bind(null, p.id)}>
                      <Button type="submit" size="sm" variant="outline">Mark complete</Button>
                    </form>
                  ) : page ? (
                    <>
                      <form action={adminSetPublishedAction.bind(null, p.id, !page.published)}>
                        <Button type="submit" size="sm" variant={page.published ? "outline" : "default"}>
                          {page.published ? "Unpublish" : "Publish page"}
                        </Button>
                      </form>
                      {page.published && <Link href={`/projects/${page.slug}`} className="text-sm text-highlighter hover:underline">View</Link>}
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
          {!projects?.length && <EmptyState>No projects in this cohort yet.</EmptyState>}
        </ul>
      </Panel>
    </div>
  );
}
