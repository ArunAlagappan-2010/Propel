import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import { createIdeaAction, createLessonAction, setLessonStatusAction } from "@/lib/actions/admin";
import { ActionForm, Field, inputClass } from "@/components/forms/action-form";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { SUBJECTS } from "@/lib/validation/onboarding";
import { STAGES } from "@/components/landing/stages";

export const metadata: Metadata = { title: "Content — Propel admin" };

export default async function ContentPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: lessons }, { data: ideas }] = await Promise.all([
    supabase.from("lessons").select("id, title, skill, milestone_position, mux_playback_id, status").order("milestone_position", { nullsFirst: false }),
    supabase.from("ideas").select("id, question, subject, level").order("subject"),
  ]);

  return (
    <div className="space-y-10">
      <PageHeader title="Content" />

      <section className="space-y-4" aria-labelledby="lessons-h">
        <h2 id="lessons-h" className="font-display text-base font-bold text-ink">Skill lessons</h2>
        <ul className="divide-y divide-rule rounded-panel border border-rule bg-sheet">
          {(lessons ?? []).map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm text-ink">{l.title}</p>
                <p className="text-pencil text-xs">
                  {[l.skill, l.milestone_position ? `Milestone ${l.milestone_position}` : null, l.mux_playback_id ? "Video attached" : "No video", l.status].filter(Boolean).join(" · ")}
                </p>
              </div>
              <form action={setLessonStatusAction.bind(null, l.id, l.status === "published" ? "draft" : "published")}>
                <Button type="submit" size="sm" variant={l.status === "published" ? "outline" : "default"}>
                  {l.status === "published" ? "Unpublish" : "Publish"}
                </Button>
              </form>
            </li>
          ))}
          {!lessons?.length && <li className="p-4"><EmptyState>No lessons yet.</EmptyState></li>}
        </ul>
        <Panel title="New lesson">
          <ActionForm action={createLessonAction} submitLabel="Save as draft" successMessage="Saved">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title" htmlFor="l-title"><input id="l-title" name="title" required className={inputClass} /></Field>
              <Field label="Skill" htmlFor="l-skill"><input id="l-skill" name="skill" placeholder="Finding good sources" className={inputClass} /></Field>
              <Field label="For milestone" htmlFor="l-pos">
                <select id="l-pos" name="milestonePosition" defaultValue="0" className={inputClass}>
                  <option value="0">Any</option>
                  {STAGES.map((s, i) => <option key={s.name} value={i + 1}>{i + 1}. {s.name}</option>)}
                </select>
              </Field>
              <Field label="Mux playback ID" htmlFor="l-mux" hint="From the Mux dashboard. Captions are set there too.">
                <input id="l-mux" name="muxPlaybackId" className={inputClass} />
              </Field>
            </div>
          </ActionForm>
        </Panel>
      </section>

      <section className="space-y-4" aria-labelledby="ideas-h">
        <h2 id="ideas-h" className="font-display text-base font-bold text-ink">Idea bank</h2>
        <ul className="divide-y divide-rule rounded-panel border border-rule bg-sheet">
          {(ideas ?? []).map((i) => (
            <li key={i.id} className="px-4 py-3">
              <p className="text-sm text-ink">{i.question}</p>
              <p className="text-pencil text-xs">{[i.subject, i.level].filter(Boolean).join(" · ")}</p>
            </li>
          ))}
          {!ideas?.length && <li className="p-4"><EmptyState>No ideas yet.</EmptyState></li>}
        </ul>
        <Panel title="New idea">
          <ActionForm action={createIdeaAction} submitLabel="Add idea" successMessage="Added">
            <Field label="Research question" htmlFor="i-q"><input id="i-q" name="question" required className={inputClass} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Subject" htmlFor="i-subject">
                <select id="i-subject" name="subject" className={inputClass}>
                  {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Level" htmlFor="i-level">
                <select id="i-level" name="level" defaultValue="" className={inputClass}>
                  <option value="">Any</option>
                  <option value="middle">Middle school</option>
                  <option value="high">High school</option>
                  <option value="college">College</option>
                </select>
              </Field>
            </div>
          </ActionForm>
        </Panel>
      </section>
    </div>
  );
}
