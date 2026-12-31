import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { TextLink } from "@/components/public/action";
import s from "@/components/public/public.module.css";

type Portfolio = {
  name: string;
  username: string;
  projects: { slug: string; question: string | null; team: string; role: string; cohort: string; starts_on: string; weeks: number; certificate: string | null }[];
};

const ROLE: Record<string, string> = {
  lead_researcher: "Lead researcher", writer: "Writer", builder: "Builder", presenter: "Presenter",
};

async function load(username: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_portfolio", { p_username: username });
  return (data as Portfolio | null) ?? null;
}

export async function generateMetadata(props: PageProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await props.params;
  const p = await load(username);
  // Shared by link: a student's name shouldn't lead strangers here from a search.
  return { robots: NOT_IN_SEARCH, ...(p ? { title: `${p.name} — Propel portfolio` } : {}) };
}

export default async function PortfolioPublicPage(props: PageProps<"/u/[username]">) {
  const { username } = await props.params;
  const p = await load(username);
  if (!p) notFound();
  const month = (d: Date) => d.toLocaleDateString([], { month: "short", year: "numeric" });
  return (
    <PublicShell>
      <PageHead
        title={p.name}
        meta={
          p.projects.length
            ? `Research portfolio on Propel, ${p.projects.length} published project${p.projects.length === 1 ? "" : "s"}`
            : "Research portfolio on Propel"
        }
      />
      <div data-contrast-scope className="px-4 pt-16 sm:px-6 sm:pt-20">
        {p.projects.length ? (
          <ul className="flex max-w-4xl flex-col gap-12">
            {p.projects.map((x) => {
              const start = new Date(x.starts_on);
              const end = new Date(start.getTime() + x.weeks * 7 * 86_400_000);
              return (
                <li key={x.slug} className="flex flex-col gap-2">
                  <h2 className={s.itemTitle}>
                    <TextLink href={`/projects/${x.slug}`}>{x.question ?? x.team}</TextLink>
                  </h2>
                  <p className={s.meta}>
                    {ROLE[x.role] ?? x.role} in {x.team}, {x.cohort}, {month(start)} to {month(end)}
                  </p>
                  {x.certificate && (
                    <p className={s.body}>
                      <TextLink href={`/certificates/${x.certificate}`}>Verified certificate</TextLink>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={`${s.intro} max-w-[34rem]`}>No published projects yet.</p>
        )}
      </div>
    </PublicShell>
  );
}
