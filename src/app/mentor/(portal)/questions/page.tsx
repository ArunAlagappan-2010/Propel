import { LocalTime } from "@/components/local-time";
import type { Metadata } from "next";
import { requireMentor, getNames } from "@/lib/auth/session";
import { getMentorQuestions, getMentorTeams } from "@/lib/mentor/data";
import { answerQuestionAction } from "@/lib/actions/mentor";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, Field, inputClass } from "@/components/forms/action-form";
import { PageHeader, EmptyState } from "@/components/layout/app-shell";
import { ReportButton } from "@/components/team/report-button";

export const metadata: Metadata = { title: "Questions — Propel" };

export default async function MentorQuestionsPage(props: PageProps<"/mentor/questions">) {
  const { q } = await props.searchParams;
  const search = typeof q === "string" ? q.trim().toLowerCase() : "";
  const viewer = await requireMentor();
  const teams = await getMentorTeams(viewer);
  const teamIds = teams.map((t) => t.id);
  const open = await getMentorQuestions(teamIds, "open");
  const answered = (await getMentorQuestions(teamIds, "answered")).filter(
    (x) => !search || x.body.toLowerCase().includes(search) || x.subject.toLowerCase().includes(search),
  );
  const supabase = await createClient();
  const { data: answers } = answered.length
    ? await supabase.from("answers").select("id, question_id, mentor_id, body").in("question_id", answered.map((a) => a.id))
    : { data: [] };
  const names = await getNames([...open.map((x) => x.student_id), ...(answers ?? []).map((a) => a.mentor_id)]);

  return (
    <div className="space-y-10">
      <PageHeader
        title="Questions"
        description="Other teams' questions show up here after 12 hours without an answer."
      />

      <section aria-labelledby="open-q" className="space-y-8">
        <h2 id="open-q" className="font-display text-base font-bold text-ink">Waiting for an answer</h2>
        {open.map((x) => (
          <article key={x.id} className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className="text-pencil text-xs">
                {x.subject} · {x.teams?.name} · {names.get(x.student_id)?.name ?? "Student"} ·{" "}
                <LocalTime at={x.created_at} options={{ dateStyle: "short", timeStyle: "short" }} />
                {!teamIds.includes(x.team_id) && " · escalated"}
              </p>
              <ReportButton targetType="question" targetId={x.id} />
            </div>
            <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{x.body}</p>
            <ActionForm action={answerQuestionAction} submitLabel="Answer" pendingLabel="Posting…" className="mt-3">
              <input type="hidden" name="questionId" value={x.id} />
              <Field label="Your answer" htmlFor={`a-${x.id}`}>
                <textarea id={`a-${x.id}`} name="body" rows={3} className={inputClass} />
              </Field>
            </ActionForm>
          </article>
        ))}
        {!open.length && <EmptyState>No open questions.</EmptyState>}
      </section>

      <section aria-labelledby="library" className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="library" className="font-display text-base font-bold text-ink">Q&amp;A library</h2>
          <form className="flex gap-2" role="search">
            <label htmlFor="q" className="sr-only">Search answered questions</label>
            <input id="q" name="q" defaultValue={search} placeholder="Search answered questions" className={inputClass} />
          </form>
        </div>
        {answered.map((x) => (
          <article key={x.id} className="min-w-0">
            <p className="text-pencil text-xs">{x.subject}</p>
            <p className="text-sm text-ink">{x.body}</p>
            {(answers ?? []).filter((a) => a.question_id === x.id).map((a) => (
              <p key={a.id} className="mt-2 border-l-2 border-highlighter pl-3 text-sm text-graphite">
                {a.body} <span className="text-pencil text-xs">· {names.get(a.mentor_id)?.name}</span>
              </p>
            ))}
          </article>
        ))}
        {!answered.length && <EmptyState>{search ? "Nothing matches that search." : "Answered questions are saved here."}</EmptyState>}
      </section>
    </div>
  );
}
