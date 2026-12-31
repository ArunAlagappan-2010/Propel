import { LocalTime } from "@/components/local-time";
import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireStudentHome } from "@/lib/auth/session";
import { getMyTeamId, getTeamContext, MILESTONE_LABEL } from "@/lib/team/data";
import { Panel, EmptyState } from "@/components/layout/app-shell";
import { Trail } from "@/components/team/trail";
import { buttonVariants } from "@/components/ui/button";
import { requestNow } from "@/lib/time";
import { formatDay } from "@/lib/format-day";
import { FinishSetup } from "./finish-setup";

export const metadata: Metadata = { title: "Home — Propel" };

type NextStep = { title: string; detail: string; href: string; cta: string };

/**
 * Student Home (ARCHITECTURE.md §3, S1): the next step leads, then the
 * project trail, this week and the team pulse. The next step is worked out from real state,
 * most urgent first.
 */
export default async function StudentHome() {
  const viewer = await requireStudentHome();
  const supabase = await createClient();

  const { data: enrolments } = await supabase
    .from("enrolments")
    .select("cohort_id, cohorts(name, status, starts_on)")
    .eq("student_id", viewer.id);
  // The latest one, for students who have been in more than one.
  const cohort =
    (enrolments ?? [])
      .flatMap((e) => e.cohorts ?? [])
      .sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] ?? null;

  const teamId = await getMyTeamId(viewer.id);
  const ctx = teamId ? await getTeamContext(teamId) : null;

  const milestones = ctx?.project
    ? ((
        await supabase
          .from("milestones")
          .select("id, title, status, position, due_on")
          .eq("project_id", ctx.project.id)
          .order("position")
      ).data ?? [])
    : [];

  const { data: checkIns } = teamId
    ? await supabase
        .from("check_ins")
        .select("id, scheduled_at, meeting_url")
        .eq("team_id", teamId)
        .order("scheduled_at", { ascending: false })
        .limit(6)
    : { data: [] };
  const now = requestNow();
  const upcoming = (checkIns ?? [])
    .filter((c) => new Date(c.scheduled_at).getTime() > now)
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0];
  const lastPast = (checkIns ?? []).find((c) => new Date(c.scheduled_at).getTime() <= now);

  const { data: updates } = (checkIns ?? []).length
    ? await supabase
        .from("progress_updates")
        .select("id, check_in_id, student_id, did, next, stuck")
        .in(
          "check_in_id",
          (checkIns ?? []).map((c) => c.id),
        )
    : { data: [] };
  const myLastUpdate = lastPast
    ? (updates ?? []).find((u) => u.check_in_id === lastPast.id && u.student_id === viewer.id)
    : undefined;

  const current = milestones.find((m) => ["open", "submitted", "changes_requested"].includes(m.status));
  const { count: myOpenTasks } = current
    ? await supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("milestone_id", current.id)
        .eq("owner_id", viewer.id)
        .neq("column", "done")
    : { count: 0 };

  let next: NextStep;
  if (!cohort) {
    next = {
      title: "You're on the waitlist",
      detail: "You'll join the next cohort automatically when enrolment opens, and get a notification here.",
      href: "/app/learn",
      cta: "Browse the idea bank",
    };
  } else if (!ctx) {
    next = {
      title: "Your team is being built",
      detail: `${cohort.name} is matching students by interests and free time. You'll get a notification when your team is ready.`,
      href: "/app/learn",
      cta: "Browse the idea bank",
    };
  } else if (current?.status === "changes_requested") {
    next = {
      title: `Fix ${current.title} and resubmit`,
      detail: "Your mentor asked for changes. Read their comments, then submit again.",
      href: "/app/team/milestones",
      cta: "See comments",
    };
  } else if (lastPast && !myLastUpdate) {
    next = {
      title: "Post your progress update",
      detail: "Three lines from the last check-in: what you did, what's next, where you're stuck.",
      href: "/app/team/check-ins",
      cta: "Post update",
    };
  } else if (current?.status === "open") {
    next = {
      title: `Work on ${current.title}`,
      detail: myOpenTasks
        ? `You have ${myOpenTasks} open task${myOpenTasks === 1 ? "" : "s"} for this milestone.`
        : "Split it into tasks on the board, then submit it for review when it's ready.",
      href: "/app/team/board",
      cta: "Open the board",
    };
  } else if (current?.status === "submitted") {
    next = {
      title: `${current.title} is with your mentor`,
      detail: "Nothing to do until they review it. Get a head start on the next milestone.",
      href: "/app/team/notes",
      cta: "Open notes",
    };
  } else {
    next = {
      title: "You're on track",
      detail: "Every milestone so far is approved. Get ready for Showcase Day.",
      href: "/app/showcase",
      cta: "See Showcase",
    };
  }

  return (
    <div className="flex flex-col gap-14">
      {viewer.status === "active" ? (
        <section aria-label="Next step" className="flex flex-col items-start gap-3">
          <h1 className="font-display text-2xl font-bold text-ink">{next.title}</h1>
          <p className="max-w-2xl text-sm text-graphite">{next.detail}</p>
          <Link href={next.href} className={`${buttonVariants()} mt-2`}>
            {next.cta}
          </Link>
        </section>
      ) : (
        <FinishSetup userId={viewer.id} />
      )}

      {milestones.length > 0 && (
        <Panel title="Your project">
          <Trail milestones={milestones} />
        </Panel>
      )}

      <div className="grid gap-14 md:grid-cols-2 md:gap-10">
        <Panel title="This week">
          <ul className="space-y-3 text-sm">
            <li>
              <p className="text-pencil text-xs">Next check-in</p>
              {upcoming ? (
                <p className="text-graphite">
                  <LocalTime
                    at={upcoming.scheduled_at}
                    options={{ weekday: "long", hour: "numeric", minute: "2-digit" }}
                  />
                  {upcoming.meeting_url && (
                    <>
                      {" · "}
                      <a href={upcoming.meeting_url} target="_blank" rel="noreferrer" className="text-highlighter hover:underline">
                        Join call
                      </a>
                    </>
                  )}
                </p>
              ) : (
                <p className="text-graphite">Not scheduled yet</p>
              )}
            </li>
            <li>
              <p className="text-pencil text-xs">Current milestone</p>
              <p className="text-graphite">
                {current
                  ? `${current.title} · ${MILESTONE_LABEL[current.status]}${current.due_on ? ` · due ${formatDay(current.due_on)}` : ""}`
                  : "None open"}
              </p>
            </li>
          </ul>
        </Panel>

        <Panel title="Team pulse">
          {ctx ? (
            (updates ?? []).length ? (
              <ul className="space-y-3 text-sm">
                {(updates ?? []).slice(0, 4).map((u) => (
                  <li key={u.id}>
                    <p className="text-pencil text-xs">
                      {u.student_id === viewer.id ? "You" : (ctx.names.get(u.student_id)?.name ?? "Teammate")}
                    </p>
                    <p className="text-graphite">{u.did}</p>
                    {u.stuck && <p className="text-xs text-highlighter">Stuck: {u.stuck}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState>No updates yet. They show up here after each check-in.</EmptyState>
            )
          ) : (
            <EmptyState>Your team&apos;s updates show up here once teams are built.</EmptyState>
          )}
        </Panel>
      </div>
    </div>
  );
}
