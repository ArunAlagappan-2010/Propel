import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { TextLink } from "@/components/public/action";
import s from "@/components/public/public.module.css";

export const metadata: Metadata = { title: "Showcase — Propel" };

export default async function ShowcaseCycle(props: PageProps<"/showcase/[cycle]">) {
  const { cycle } = await props.params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_public_projects");
  const projects = (data ?? []).filter((p) => p.cohort_id === cycle);
  if (!projects.length) notFound();
  return (
    <PublicShell>
      <PageHead
        title={projects[0].cohort}
        meta={`${projects.length} project${projects.length === 1 ? "" : "s"} `}
      />
      <div data-contrast-scope className="px-4 pt-16 sm:px-6 sm:pt-20">
        <ul className="flex max-w-4xl flex-col gap-10">
          {projects.map((p) => (
            <li key={p.slug} className="flex flex-col gap-2">
              <h2 className={s.itemTitle}>
                <TextLink href={`/projects/${p.slug}`}>{p.question ?? p.team}</TextLink>
              </h2>
              {p.question ? <p className={s.meta}>{p.team}</p> : null}
            </li>
          ))}
        </ul>
      </div>
    </PublicShell>
  );
}
