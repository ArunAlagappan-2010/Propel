import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, getNames } from "@/lib/auth/session";
import { assignMentorAction, generateSuggestionsAction, loadCandidates } from "@/lib/actions/admin";
import { scoreTeam } from "@/lib/team-builder/scoring";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { inputClass } from "@/components/forms/action-form";
import { TeamEditor } from "./team-editor";

export const metadata: Metadata = { title: "Team builder — Propel admin" };

export default async function TeamBuilderPage(props: PageProps<"/admin/team-builder">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const supabase = await createClient();
  const { data: cohorts } = await supabase
    .from("cohorts")
    .select("id, name, status")
    .in("status", ["enrolling", "team_building", "active", "showcase"])
    .order("starts_on", { ascending: false });
  const cohortId = typeof sp.cohort === "string" ? sp.cohort : cohorts?.[0]?.id;
  const cohort = cohorts?.find((c) => c.id === cohortId);
  const optionId = typeof sp.option === "string" ? sp.option : null;

  if (!cohort) {
    return (
      <div>
        <PageHeader title="Team builder" />
        <EmptyState>No cohort is enrolling or building teams. Create one under Cohorts.</EmptyState>
      </div>
    );
  }

  const { data: teams } = await supabase
    .from("teams")
    .select("id, name, checkin_day_time, team_mentors(mentor_id, is_interim_admin), team_members(student_id)")
    .eq("cohort_id", cohort.id)
    .order("name");

  const { data: approvedMentors } = await supabase
    .from("mentor_profiles")
    .select("user_id")
    .eq("status", "approved");
  const mentorNames = await getNames([
    ...(approvedMentors ?? []).map((m) => m.user_id),
    ...(teams ?? []).flatMap((t) => t.team_mentors.map((m) => m.mentor_id)),
  ]);
  const mentors = (approvedMentors ?? []).map((m) => ({
    id: m.user_id,
    name: mentorNames.get(m.user_id)?.name ?? "Mentor",
  }));

  const cohortPicker = (
    <form className="flex items-end gap-2">
      <label htmlFor="cohort" className="sr-only">Cohort</label>
      <select id="cohort" name="cohort" defaultValue={cohort.id} className={inputClass}>
        {cohorts!.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      <Button type="submit" variant="outline">Open</Button>
    </form>
  );

  // Teams already confirmed: show them, with mentor reassignment.
  if (teams?.length) {
    return (
      <div className="space-y-6">
        <PageHeader title="Team builder" description={`${cohort.name}: teams are locked for this cohort.`} action={cohortPicker} />
        <ul className="grid gap-3 md:grid-cols-2">
          {teams.map((t) => {
            const m = t.team_mentors[0];
            return (
              <li key={t.id} className="rounded-panel border border-rule bg-sheet p-4">
                <div className="flex items-center justify-between">
                  <Link href={`/admin/teams/${t.id}/milestones`} className="font-display text-base font-bold text-ink hover:underline">
                    {t.name}
                  </Link>
                  <span className="text-pencil text-xs">{t.team_members.length} members</span>
                </div>
                <p className="text-pencil text-xs">
                  Mentor: {m ? `${mentorNames.get(m.mentor_id)?.name ?? "—"}${m.is_interim_admin ? " (interim admin)" : ""}` : "none"}
                  {t.checkin_day_time && ` · ${t.checkin_day_time}`}
                </p>
                <form action={assignMentorAction.bind(null, t.id)} className="mt-3 flex gap-2">
                  <label htmlFor={`assign-${t.id}`} className="sr-only">Mentor for {t.name}</label>
                  <select id={`assign-${t.id}`} name="mentorId" defaultValue={m && !m.is_interim_admin ? m.mentor_id : ""} className={inputClass}>
                    <option value="">Me (interim admin mentor)</option>
                    {mentors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  <Button type="submit" variant="outline">Assign</Button>
                </form>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const candidates = await loadCandidates(cohort.id);
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const { data: suggestions } = await supabase
    .from("team_suggestions")
    .select("id, arrangement, score")
    .eq("cohort_id", cohort.id)
    .order("score", { ascending: false });
  const picked = suggestions?.find((s) => s.id === optionId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team builder"
        description={`${cohort.name}: ${candidates.length} active students enrolled. Teams are scored on shared interests (35%), shared free time (30%), school-level spread (15%), role coverage (10%) and time zones (10%).`}
        action={cohortPicker}
      />

      {picked ? (
        <Panel title="Edit and confirm">
          <TeamEditor
            key={picked.id}
            cohortId={cohort.id}
            candidates={candidates}
            arrangement={picked.arrangement as string[][]}
            mentors={mentors}
          />
        </Panel>
      ) : (
        <>
          <form action={generateSuggestionsAction.bind(null, cohort.id)}>
            <Button type="submit" disabled={candidates.length < 3}>
              {suggestions?.length ? "Regenerate 3 options" : "Generate 3 options"}
            </Button>
            {candidates.length < 3 && (
              <p className="text-pencil mt-2 text-xs">You need at least 3 active students to build a team.</p>
            )}
          </form>
          <div className="grid gap-4 lg:grid-cols-3">
            {(suggestions ?? []).map((s, i) => {
              const arr = s.arrangement as string[][];
              return (
                <section key={s.id} className="rounded-panel border border-rule bg-sheet p-4">
                  <div className="mb-3 flex items-baseline justify-between">
                    <h2 className="font-display text-base font-bold text-ink">Option {i + 1}</h2>
                    <span className="font-display text-2xl font-bold text-ink">{s.score}</span>
                  </div>
                  <ol className="space-y-2 text-sm">
                    {arr.map((team, ti) => (
                      <li key={ti}>
                        <p className="text-pencil text-xs">
                          Team {ti + 1} · fit {scoreTeam(team.map((id) => byId.get(id)!).filter(Boolean)).total}
                        </p>
                        <p className="text-graphite">{team.map((id) => byId.get(id)?.name ?? "?").join(", ")}</p>
                      </li>
                    ))}
                  </ol>
                  <Link href={`?cohort=${cohort.id}&option=${s.id}`} className={`${buttonVariants({ variant: "outline" })} mt-4`}>
                    Use this option
                  </Link>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
