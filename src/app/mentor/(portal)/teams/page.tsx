import Link from "next/link";
import type { Metadata } from "next";
import { requireMentor } from "@/lib/auth/session";
import { getMentorProjects, type MentorProject } from "@/lib/mentor/data";
import { PageHeader, EmptyState } from "@/components/layout/app-shell";

export const metadata: Metadata = { title: "Projects — Propel" };

const STATUS: Record<MentorProject["status"], string> = {
  planning: "Planning",
  active: "In progress",
  complete: "Complete",
};

export default async function MentorProjectsPage() {
  const viewer = await requireMentor();
  const projects = await getMentorProjects(viewer);
  const current = projects.filter((p) => !isPast(p));
  const past = projects.filter((p) => isPast(p));

  return (
    <div>
      <PageHeader title="Projects" />
      {!projects.length && (
        <EmptyState>No projects yet. An admin assigns mentors when teams are built.</EmptyState>
      )}
      <div className="space-y-14">
        {current.length > 0 && <ProjectList title="Current" projects={current} />}
        {past.length > 0 && <ProjectList title="Past" projects={past} />}
      </div>
    </div>
  );
}

function ProjectList({ title, projects }: { title: string; projects: MentorProject[] }) {
  return (
    <section>
      <h2 className="mb-5 font-display text-lg text-ink">{title}</h2>
      <ul className="space-y-3">
        {projects.map((p) => (
          <li key={p.teamId} className="rounded-panel border border-rule bg-sheet p-5">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div className="min-w-0 flex-1">
                <p className="text-ink text-base text-pretty">
                  {p.question ?? "Question not chosen yet"}
                </p>
                <p className="mt-1 text-pencil text-sm">
                  {p.teamName}
                  {p.cohort && `, ${p.cohort}`}
                  {p.interim && " (interim mentor)"}
                </p>
              </div>
              <span className="shrink-0 text-graphite text-sm">{STATUS[p.status]}</span>
            </div>

            {p.total > 0 && (
              <div className="mt-4 flex items-center gap-3">
                <div
                  className="h-1 flex-1 overflow-hidden rounded-full bg-smudge"
                  role="img"
                  aria-label={`${p.approved} of ${p.total} milestones approved`}
                >
                  <div
                    className="h-full rounded-full bg-highlighter"
                    style={{ width: `${(p.approved / p.total) * 100}%` }}
                  />
                </div>
                <span className="shrink-0 text-pencil text-xs tabular-nums">
                  {p.approved}/{p.total} milestones
                </span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link href={`/mentor/teams/${p.teamId}/milestones`} className="text-action hover:underline">
                Open team space
              </Link>
              {p.publicSlug && (
                <Link href={`/projects/${p.publicSlug}`} className="text-action hover:underline">
                  View public page
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Finished work: the project is complete or its cohort has wrapped up. */
function isPast(p: MentorProject) {
  return p.status === "complete" || p.cohortStatus === "completed";
}
