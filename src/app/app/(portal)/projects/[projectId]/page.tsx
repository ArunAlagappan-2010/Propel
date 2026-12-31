import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/auth/session";
import { getMyProjects } from "@/lib/library/data";
import { getTeamContext } from "@/lib/team/data";
import { PageHeader } from "@/components/layout/app-shell";
import { ProjectLibrary } from "@/components/library/project-library";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My projects — Propel" };

export default async function MyProjectPage(props: PageProps<"/app/projects/[projectId]">) {
  const { projectId } = await props.params;
  const viewer = await requireStudent();
  const projects = await getMyProjects(viewer.id);
  const project = projects.find((p) => p.id === projectId);
  if (!project) notFound();
  const ctx = await getTeamContext(project.teamId);
  if (!ctx) notFound();

  return (
    <div>
      <PageHeader title="My projects" />
      <nav aria-label="Choose a project" className="mb-12">
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map((p) => {
            const current = p.id === projectId;
            return (
              <li key={p.id}>
                <Link
                  href={`/app/projects/${p.id}`}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "block h-full rounded-panel border p-4 transition-colors",
                    current ? "border-highlighter bg-sheet" : "border-rule hover:bg-sheet",
                  )}
                >
                  <span className="block text-sm text-pretty text-ink">{p.question ?? "Question not chosen yet"}</span>
                  <span className="mt-1 block text-xs text-pencil">{[p.team, p.cohort].filter(Boolean).join(", ")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <ProjectLibrary
        projectId={projectId}
        members={ctx.members}
        basePath={`/app/projects/${projectId}`}
        viewerId={viewer.id}
        canDeleteAll={false}
        search={await props.searchParams}
      />
    </div>
  );
}
