import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireStudent } from "@/lib/auth/session";
import { setProjectPublishedAction, setUsernameAction } from "@/lib/actions/student";
import { ROLE_LABEL } from "@/lib/team/data";
import { ActionForm, Field, inputClass } from "@/components/forms/action-form";
import { PageHeader, Panel, EmptyState } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Portfolio — Propel" };

export default async function PortfolioPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("team_members")
    .select("team_id, team_role, teams(name, cohorts(name, starts_on, weeks))")
    .eq("student_id", viewer.id);
  const teamIds = (memberships ?? []).map((m) => m.team_id);
  const { data: projects } = teamIds.length
    ? await supabase
        .from("projects")
        .select("id, team_id, question, status, project_pages(slug, published)")
        .in("team_id", teamIds)
    : { data: [] };
  const { data: certs } = await supabase
    .from("certificates")
    .select("id, project_id, verify_code")
    .eq("student_id", viewer.id);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Portfolio"
      />

      <Panel title="Your public link">
        {viewer.username ? (
          <p className="mb-4 text-sm text-graphite">
            <Link href={`/u/${viewer.username}`} className="text-highlighter hover:underline">
              /u/{viewer.username}
            </Link>
          </p>
        ) : (
          <p className="text-pencil mb-4 text-sm">Pick a username to get a shareable portfolio link.</p>
        )}
        <ActionForm action={setUsernameAction} submitLabel={viewer.username ? "Change" : "Save"} successMessage="Saved" submitVariant="outline">
          <Field label="Username" htmlFor="username">
            <input id="username" name="username" defaultValue={viewer.username ?? ""} className={inputClass} maxLength={24} />
          </Field>
        </ActionForm>
      </Panel>

      <section aria-labelledby="projects">
        <h2 id="projects" className="font-display mb-3 text-base font-bold text-ink">Projects</h2>
        <ul className="space-y-8">
          {(memberships ?? []).map((m) => {
            const p = (projects ?? []).find((x) => x.team_id === m.team_id);
            const page = p?.project_pages ?? null;
            const cert = (certs ?? []).find((c) => c.project_id === p?.id);
            return (
              <li key={m.team_id} className="min-w-0">
                <p className="text-pencil text-xs">
                  {m.teams?.cohorts?.name} · {m.teams?.name} · {ROLE_LABEL[m.team_role]}
                </p>
                <p className="mt-1 text-sm text-ink">{p?.question ?? "Question not written yet"}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  {p?.status !== "complete" && <span className="text-pencil text-xs">In progress</span>}
                  {page && (
                    <>
                      <form action={setProjectPublishedAction.bind(null, p!.id, !page.published)}>
                        <Button type="submit" size="sm" variant="outline">
                          {page.published ? "Make private" : "Publish project page"}
                        </Button>
                      </form>
                      {page.published && (
                        <Link href={`/projects/${page.slug}`} className="text-highlighter hover:underline">
                          View page
                        </Link>
                      )}
                    </>
                  )}
                  {cert && (
                    <Link href={`/certificates/${cert.verify_code}`} className="text-highlighter hover:underline">
                      Certificate
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
          {!memberships?.length && <EmptyState>Finished projects show up here.</EmptyState>}
        </ul>
      </section>
    </div>
  );
}
