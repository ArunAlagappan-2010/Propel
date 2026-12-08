import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { TextLink } from "@/components/public/action";
import s from "@/components/public/public.module.css";

export const metadata: Metadata = { title: "Projects — Propel", description: "Research projects by Propel student teams." };

export default async function ProjectsIndex() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_public_projects");
  const projects = data ?? [];
  return (
    <PublicShell>
      <PageHead
        title="Projects"
        meta={projects.length ? `${projects.length} published` : undefined}
      />
      <div data-contrast-scope className="px-4 pt-16 sm:px-6 sm:pt-20">
        {projects.length ? (
          <ul className="flex max-w-4xl flex-col gap-10">
            {projects.map((p) => (
              <li key={p.slug} className="flex flex-col gap-2">
                <h2 className={s.itemTitle}>
                  <TextLink href={`/projects/${p.slug}`}>{p.question ?? p.team}</TextLink>
                </h2>
                <p className={s.meta}>{p.question ? `${p.team}, ${p.cohort}` : p.cohort}</p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex max-w-[34rem] flex-col gap-3">
            <p className={s.intro}>The first projects publish after the first Showcase Day.</p>
            <p className={s.body}>
              <TextLink href="/signup">Join the next cohort</TextLink>
            </p>
          </div>
        )}
      </div>
    </PublicShell>
  );
}
