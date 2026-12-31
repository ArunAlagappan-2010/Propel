import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead, PageSection } from "@/components/public/page-head";
import { TextLink } from "@/components/public/action";
import s from "@/components/public/public.module.css";

type PublicProject = {
  slug: string;
  question: string | null;
  summary: string | null;
  team: string;
  abstract: string | null;
  recording_url: string | null;
  cohort: { name: string; starts_on: string; weeks: number };
  members: { name: string; username: string | null; role: string }[];
  mentors: string[];
  sources: { title: string; url: string | null; citation: string | null }[];
};

const ROLE: Record<string, string> = {
  lead_researcher: "Lead researcher", writer: "Writer", builder: "Builder", presenter: "Presenter",
};

async function load(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_project", { p_slug: slug });
  return (data as PublicProject | null) ?? null;
}

export async function generateMetadata(props: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const p = await load(slug);
  return p ? { title: `${p.question ?? p.team} — Propel`, description: p.abstract ?? p.summary ?? undefined, alternates: { canonical: `/projects/${slug}` } } : {};
}

export default async function ProjectPage(props: PageProps<"/projects/[slug]">) {
  const { slug } = await props.params;
  const p = await load(slug);
  if (!p) notFound();
  const abstract = p.abstract ?? p.summary;
  return (
    <PublicShell>
      <PageHead title={p.question ?? p.team} meta={`${p.team}, ${p.cohort.name}`}>
        {p.recording_url ? (
          <p className={s.body}>
            <TextLink href={p.recording_url}>Watch the Showcase Day recording</TextLink>
          </p>
        ) : null}
      </PageHead>

      <div data-contrast-scope className="flex flex-col gap-20 px-4 pt-16 sm:gap-24 sm:px-6 sm:pt-20">
        {abstract && (
          <PageSection id="abstract" title="Abstract">
            <p className={`${s.intro} max-w-[40rem]`}>{abstract}</p>
          </PageSection>
        )}

        <PageSection id="team" title="Team" note={p.team}>
          <ul className="flex max-w-3xl flex-col gap-4">
            {p.members.map((m) => (
              <li key={m.name} className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                {m.username ? (
                  <TextLink href={`/u/${m.username}`} className={s.itemTitle}>
                    {m.name}
                  </TextLink>
                ) : (
                  <span className={s.itemTitle}>{m.name}</span>
                )}
                <span className={s.meta}>{ROLE[m.role] ?? m.role}</span>
              </li>
            ))}
            {p.mentors.length > 0 && (
              <li className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className={s.itemTitle}>{p.mentors.join(", ")}</span>
                <span className={s.meta}>{p.mentors.length === 1 ? "Mentor" : "Mentors"}</span>
              </li>
            )}
          </ul>
        </PageSection>

        {p.sources.length > 0 && (
          <PageSection
            id="sources"
            title="Sources"
            note={`${p.sources.length} source${p.sources.length === 1 ? "" : "s"} cited`}
          >
            <ol className="flex max-w-3xl list-decimal flex-col gap-3 pl-6 marker:text-pencil">
              {p.sources.map((src, i) => (
                <li key={i} className="pl-1 text-[0.9375rem] leading-6 break-words text-graphite">
                  {src.citation ?? src.title}
                </li>
              ))}
            </ol>
          </PageSection>
        )}
      </div>
    </PublicShell>
  );
}
