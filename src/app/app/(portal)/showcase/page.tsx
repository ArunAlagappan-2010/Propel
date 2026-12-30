import { LocalTime } from "@/components/local-time";
import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireStudent } from "@/lib/auth/session";
import { getMyTeamId } from "@/lib/team/data";
import { saveShowcaseSlotAction } from "@/lib/actions/student";
import { Field, inputClass } from "@/components/forms/action-form";
import { UploadForm } from "@/components/forms/upload-form";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";

export const metadata: Metadata = { title: "Showcase — Propel" };

export default async function StudentShowcasePage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const teamId = await getMyTeamId(viewer.id);

  const { data: team } = teamId
    ? await supabase.from("teams").select("id, cohort_id").eq("id", teamId).maybeSingle()
    : { data: null };
  const { data: showcase } = team
    ? await supabase
        .from("showcases")
        .select("id, starts_at, meeting_url, recording_url")
        .eq("cohort_id", team.cohort_id)
        .maybeSingle()
    : { data: null };
  const { data: slots } = showcase
    ? await supabase
        .from("showcase_slots")
        .select("team_id, position, abstract, slides_path, teams(name)")
        .eq("showcase_id", showcase.id)
        .order("position")
    : { data: [] };
  const mySlot = (slots ?? []).find((s) => s.team_id === teamId);
  const { data: project } = teamId
    ? await supabase.from("projects").select("id").eq("team_id", teamId).maybeSingle()
    : { data: null };

  // Each slot: 8–10 minutes of presenting + 5 minutes of Q&A (PLAN.md Phase 9).
  const SLOT_MINUTES = 15;
  const start = showcase?.starts_at ? new Date(showcase.starts_at) : null;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Showcase"
        description="8–10 minutes per team, then 5 minutes of questions."
        action={
          <Link href="/showcase" className="text-sm text-highlighter hover:underline">
            Past showcases
          </Link>
        }
      />

      {!showcase ? (
        <Panel>
          <EmptyState>Showcase Day for your cohort hasn&apos;t been scheduled yet.</EmptyState>
        </Panel>
      ) : (
        <>
          <Panel title="Showcase Day">
            <p className="text-sm text-graphite">
              {showcase.starts_at ? (
                <LocalTime at={showcase.starts_at} options={{ dateStyle: "full", timeStyle: "short" }} />
              ) : (
                "Date to be announced"
              )}
            </p>
            {showcase.meeting_url && (
              <a href={showcase.meeting_url} target="_blank" rel="noreferrer" className="text-sm text-highlighter hover:underline">
                Google Meet link
              </a>
            )}
          </Panel>

          <Panel title="Run order">
            <ol className="divide-y divide-rule">
              {(slots ?? []).map((s, i) => (
                <li key={s.team_id} className="flex items-center justify-between py-2 text-sm">
                  <span className={s.team_id === teamId ? "font-medium text-ink" : "text-graphite"}>
                    {i + 1}. {s.teams?.name}
                    {s.team_id === teamId && " (your team)"}
                  </span>
                  {start && (
                    <span className="text-pencil text-xs">
                      <LocalTime
                        at={new Date(start.getTime() + i * SLOT_MINUTES * 60_000).toISOString()}
                        options={{ hour: "numeric", minute: "2-digit" }}
                      />
                    </span>
                  )}
                </li>
              ))}
            </ol>
            {!slots?.length && <EmptyState>The run order will appear here.</EmptyState>}
          </Panel>

          {mySlot && project && teamId && (
            <Panel title="Your team's submission">
              <UploadForm
                action={saveShowcaseSlotAction}
                projectId={project.id}
                fileField="slides"
                maxMb={30}
                pathPrefix="showcase-"
                submitLabel="Save"
                successMessage="Saved"
              >
                <input type="hidden" name="showcaseId" value={showcase.id} />
                <input type="hidden" name="teamId" value={teamId} />
                <input type="hidden" name="projectId" value={project.id} />
                <Field label="Abstract" htmlFor="abstract" hint="150 words at most. It goes on your project page too.">
                  <textarea id="abstract" name="abstract" rows={6} defaultValue={mySlot.abstract ?? ""} className={inputClass} />
                </Field>
                <Field
                  label="Slides or demo"
                  htmlFor="slides"
                  hint={mySlot.slides_path ? "Uploaded. Choose a new file to replace it." : "PDF or slides file, up to 30 MB."}
                >
                  <input id="slides" name="slides" type="file" className="text-sm text-graphite" />
                </Field>
              </UploadForm>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
