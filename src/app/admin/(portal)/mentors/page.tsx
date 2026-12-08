import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, getNames } from "@/lib/auth/session";
import { setMentorStatusAction } from "@/lib/actions/admin";
import { PageHeader, EmptyState } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Mentors — Propel admin" };

const LEVEL: Record<string, string> = {
  high_school: "High school", college: "College", graduate: "Graduate", professional: "Professional",
};

export default async function MentorsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: mentors }, { data: assignments }] = await Promise.all([
    supabase.from("mentor_profiles").select("user_id, level, subjects, bio, status").order("status"),
    supabase.from("team_mentors").select("mentor_id, teams(name)"),
  ]);
  const names = await getNames((mentors ?? []).map((m) => m.user_id));
  const groups = [
    { status: "pending", title: "Applications" },
    { status: "approved", title: "Approved" },
    { status: "rejected", title: "Declined" },
  ] as const;

  return (
    <div className="space-y-8">
      <PageHeader title="Mentors" />
      {groups.map((g) => {
        const list = (mentors ?? []).filter((m) => m.status === g.status);
        return (
          <section key={g.status} aria-labelledby={`m-${g.status}`}>
            <h2 id={`m-${g.status}`} className="font-display mb-3 text-base font-bold text-ink">
              {g.title} <span className="text-pencil text-sm font-normal">{list.length}</span>
            </h2>
            <ul className="space-y-8">
              {list.map((m) => {
                const teams = (assignments ?? []).filter((a) => a.mentor_id === m.user_id).map((a) => a.teams?.name);
                return (
                  <li key={m.user_id} className="min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-ink">{names.get(m.user_id)?.name ?? "Mentor"}</p>
                        <p className="text-pencil text-xs">
                          {LEVEL[m.level]} · {m.subjects.join(", ")}
                          {teams.length > 0 && ` · mentoring ${teams.join(", ")}`}
                        </p>
                        {m.bio && <p className="mt-2 max-w-2xl text-sm text-graphite">{m.bio}</p>}
                      </div>
                      <div className="flex gap-2">
                        {m.status !== "approved" && (
                          <form action={setMentorStatusAction.bind(null, m.user_id, "approved")}>
                            <Button type="submit" size="sm">Approve</Button>
                          </form>
                        )}
                        {m.status !== "rejected" && (
                          <form action={setMentorStatusAction.bind(null, m.user_id, "rejected")}>
                            <Button type="submit" size="sm" variant="outline">Decline</Button>
                          </form>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
              {!list.length && <EmptyState>None.</EmptyState>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
