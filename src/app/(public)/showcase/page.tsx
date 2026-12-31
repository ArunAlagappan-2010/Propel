import { publicPage } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { TextLink } from "@/components/public/action";
import s from "@/components/public/public.module.css";

export const metadata = publicPage({
  title: "Showcase Day — student research presentations, Propel",
  description: "At Showcase Day, Propel's student teams present the research they've done with their mentors.",
  path: "/showcase",
});

export default async function ShowcaseArchive() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_public_projects");
  const cohorts = new Map<string, { name: string; starts_on: string; count: number }>();
  for (const p of data ?? []) {
    const c = cohorts.get(p.cohort_id) ?? { name: p.cohort, starts_on: p.starts_on, count: 0 };
    c.count++;
    cohorts.set(p.cohort_id, c);
  }
  return (
    <PublicShell>
      <PageHead
        title="Showcase"
        meta={cohorts.size ? `${cohorts.size} Showcase Day${cohorts.size === 1 ? "" : "s"} so far` : undefined}
      />
      <div data-contrast-scope className="px-4 pt-16 sm:px-6 sm:pt-20">
        {cohorts.size ? (
          <ul className="flex max-w-4xl flex-col gap-10">
            {[...cohorts].map(([id, c]) => (
              <li key={id} className="flex flex-col gap-2">
                <h2 className={s.itemTitle}>
                  <TextLink href={`/showcase/${id}`}>{c.name}</TextLink>
                </h2>
                <p className={s.meta}>
                  {c.count} project{c.count === 1 ? "" : "s"} presented
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex max-w-[34rem] flex-col gap-3">
            <p className={s.intro}>The first Showcase Day is coming up.</p>
            <p className={s.body}>
              <TextLink href="/innovation-tank">See the Innovation Tank</TextLink>
            </p>
          </div>
        )}
      </div>
    </PublicShell>
  );
}
