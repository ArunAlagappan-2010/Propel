import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/format-day";
import { CreateCohortForm } from "./create-cohort-form";
import { CohortRowActions } from "./cohort-row-actions";

export const metadata: Metadata = { title: "Cohorts — Propel admin" };

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  enrolling: "Enrolling",
  team_building: "Building teams",
  active: "Active",
  showcase: "Showcase",
  completed: "Completed",
};

export default async function AdminCohortsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") redirect("/");

  const { data: cohorts } = await supabase
    .from("cohorts")
    .select("id, name, starts_on, weeks, status")
    .order("starts_on", { ascending: false });

  const enrolmentCounts = new Map<string, number>();
  if (cohorts?.length) {
    const { data: counts } = await supabase
      .from("enrolments")
      .select("cohort_id")
      .in(
        "cohort_id",
        cohorts.map((c) => c.id),
      );
    for (const row of counts ?? []) {
      enrolmentCounts.set(row.cohort_id, (enrolmentCounts.get(row.cohort_id) ?? 0) + 1);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="font-display mb-6 text-xl font-bold text-ink">Cohorts</h1>

      <div className="mb-8 rounded-panel border border-rule bg-sheet p-4">
        <CreateCohortForm />
      </div>

      <ul className="divide-y divide-rule rounded-panel border border-rule bg-sheet">
        {cohorts?.length ? (
          cohorts.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="font-medium text-graphite">{c.name}</p>
                <p className="text-pencil text-xs">
                  Starts {formatDay(c.starts_on)} · {c.weeks} weeks ·{" "}
                  {enrolmentCounts.get(c.id) ?? 0} enrolled · {STATUS_LABEL[c.status]}
                </p>
              </div>
              <CohortRowActions cohortId={c.id} status={c.status} />
            </li>
          ))
        ) : (
          <li className="text-pencil px-4 py-6 text-sm">
            No cohorts yet. Create the first one above.
          </li>
        )}
      </ul>
    </div>
  );
}
