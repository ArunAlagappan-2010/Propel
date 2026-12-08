import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getNames, requireStudent } from "@/lib/auth/session";
import { getMyTeamId } from "@/lib/team/data";
import { askQuestionAction } from "@/lib/actions/student";
import { ActionForm, Field, inputClass } from "@/components/forms/action-form";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";
import { SUBJECTS } from "@/lib/validation/onboarding";
import { requestNow } from "@/lib/time";

export const metadata: Metadata = { title: "Mentors — Propel" };

export default async function StudentMentorsPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const teamId = await getMyTeamId(viewer.id);

  const { data: questions } = teamId
    ? await supabase
        .from("questions")
        .select("id, subject, body, status, created_at, student_id")
        .eq("team_id", teamId)
        .order("created_at", { ascending: false })
    : { data: [] };
  const qIds = (questions ?? []).map((q) => q.id);
  const { data: answers } = qIds.length
    ? await supabase
        .from("answers")
        .select("id, question_id, mentor_id, body, created_at")
        .in("question_id", qIds)
        .order("created_at")
    : { data: [] };

  const { data: enrolments } = await supabase
    .from("enrolments")
    .select("cohort_id")
    .eq("student_id", viewer.id);
  const cohortIds = (enrolments ?? []).map((e) => e.cohort_id);
  const { data: hours } = cohortIds.length
    ? await supabase
        .from("office_hours")
        .select("id, mentor_id, starts_at, meeting_url")
        .in("cohort_id", cohortIds)
        .gte("starts_at", new Date(requestNow() - 60 * 60 * 1000).toISOString())
        .order("starts_at")
    : { data: [] };

  const names = await getNames([
    ...(questions ?? []).map((q) => q.student_id),
    ...(answers ?? []).map((a) => a.mentor_id),
    ...(hours ?? []).map((h) => h.mentor_id),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Mentors"
        description="Your mentor sees questions first. After 12 hours, other mentors in that subject can answer."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Panel title="Ask a question">
            {teamId ? (
              <ActionForm action={askQuestionAction} submitLabel="Ask" pendingLabel="Sending…" successMessage="Sent to your mentor">
                <input type="hidden" name="teamId" value={teamId} />
                <Field label="Subject" htmlFor="q-subject">
                  <select id="q-subject" name="subject" className={inputClass} defaultValue={SUBJECTS[0]}>
                    {SUBJECTS.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                    <option>Research methods</option>
                    <option>Something else</option>
                  </select>
                </Field>
                <Field label="Your question" htmlFor="q-body">
                  <textarea id="q-body" name="body" rows={4} required className={inputClass} />
                </Field>
              </ActionForm>
            ) : (
              <EmptyState>You can ask mentors once you&apos;re on a team.</EmptyState>
            )}
          </Panel>

          <section aria-labelledby="team-questions">
            <h2 id="team-questions" className="font-display mb-3 text-base font-bold text-ink">
              Your team&apos;s questions
            </h2>
            <ul className="space-y-8">
              {(questions ?? []).map((q) => (
                <li key={q.id} className="min-w-0">
                  <p className="text-pencil text-xs">
                    {q.subject} · {names.get(q.student_id)?.name ?? "Teammate"} ·{" "}
                    {q.status === "answered" ? "Answered" : "Waiting for a mentor"}
                  </p>
                  <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{q.body}</p>
                  {(answers ?? [])
                    .filter((a) => a.question_id === q.id)
                    .map((a) => (
                      <div key={a.id} className="mt-3 rounded-control border-l-2 border-highlighter bg-paper p-3 text-sm">
                        <p className="text-pencil text-xs">{names.get(a.mentor_id)?.name ?? "Mentor"}</p>
                        <p className="whitespace-pre-wrap text-graphite">{a.body}</p>
                      </div>
                    ))}
                </li>
              ))}
              {!questions?.length && <EmptyState>No questions yet.</EmptyState>}
            </ul>
          </section>
        </div>

        <Panel title="Office hours">
          <ul className="space-y-3 text-sm">
            {(hours ?? []).map((h) => (
              <li key={h.id}>
                <p className="text-graphite">
                  {new Date(h.starts_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                </p>
                <p className="text-pencil text-xs">
                  {names.get(h.mentor_id)?.name ?? "Mentor"}
                  {h.meeting_url && (
                    <>
                      {" · "}
                      <a href={h.meeting_url} target="_blank" rel="noreferrer" className="text-highlighter hover:underline">
                        Join
                      </a>
                    </>
                  )}
                </p>
              </li>
            ))}
            {!hours?.length && <EmptyState>No office hours scheduled this week.</EmptyState>}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
