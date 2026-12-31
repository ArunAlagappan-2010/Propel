import { PublicShell } from "@/components/layout/public-shell";
import { BigWord } from "@/components/public/big-word";
import { StageTrail } from "@/components/public/stage-trail";
import { STAGES } from "@/components/landing/stages";
import { ActionButton, ActionLink, TextLink } from "@/components/public/action";
import s from "@/components/public/public.module.css";
import { DESCRIPTION, SITE_NAME, publicPage } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";

export const metadata = publicPage({
  title: "Propel — free research program for high school students",
  description: DESCRIPTION,
  path: "/",
});

/** Tells search engines who runs the site, in their own format. */
const STRUCTURED = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      "@id": `${siteUrl()}/#organization`,
      name: SITE_NAME,
      url: siteUrl(),
      logo: `${siteUrl()}/icon.png`,
      description: DESCRIPTION,
    },
    {
      "@type": "WebSite",
      name: SITE_NAME,
      url: siteUrl(),
      publisher: { "@id": `${siteUrl()}/#organization` },
    },
  ],
};

const POINTS = [
  {
    title: "A real team",
    text: "You're matched with 3–4 students who share your interests and your free time.",
  },
  {
    title: "A real mentor",
    text: "Someone who's done research checks your plan, reviews each milestone and answers questions.",
  },
  {
    title: "A real result",
    text: "Present at Showcase Day, publish a project page, and get a certificate anyone can verify.",
  },
];

export default function Home() {
  return (
    <PublicShell hero>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED).replace(/</g, "\\u003c") }}
      />
      {/* Hero: the word the backdrop draws (the cursor's wake slits it), then the pitch. */}
      <section
        data-contrast-scope
        className={`${s.heroFade} flex min-h-[calc(100svh-80px)] flex-col justify-end gap-8 px-4 pb-10 sm:px-6`}
      >
        <BigWord as="h1" text="Propel" backdrop className="text-[var(--band-title)]" />
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <p className={`${s.legible} max-w-[36rem] text-base leading-7 text-ink`}>
            A free platform where students do real research projects together, in small teams of
            3–4, guided by mentors, over about ten weeks.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <ActionButton href="/signup">Join the next cohort</ActionButton>
            <ActionLink href="/innovation-tank">See the Innovation Tank</ActionLink>
          </div>
        </div>
      </section>

      {/* Below the hero, the quiet register: light type, violet only, one moving line. */}
      <div data-contrast-scope className="flex flex-col gap-28 px-4 pt-28 sm:gap-40 sm:px-6 sm:pt-40">
        <section aria-labelledby="platform" className="grid gap-14 lg:grid-cols-12 lg:gap-x-8">
          <h2 id="platform" className="sr-only">
            A free, student-led research program
          </h2>
          <p className={`${s.lead} max-w-[34rem] lg:col-span-6`}>For students aged 11 to 22.</p>
          <dl className="flex max-w-[34rem] flex-col gap-8 lg:col-span-5 lg:col-start-8">
            {POINTS.map((p) => (
              <div key={p.title} className="flex flex-col gap-1.5">
                <dt className={s.itemTitle}>{p.title}</dt>
                <dd className={s.body}>{p.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="stages" className="flex flex-col gap-12 sm:gap-16">
          <div className="flex flex-col gap-3">
            <h2 id="stages" className={s.sectionTitle}>
              Five stages, one at a time
            </h2>
            <p className={`${s.body} max-w-[36rem]`}>
              About ten weeks. Your mentor checks each stage before your team moves on.
            </p>
          </div>
          <StageTrail stages={STAGES} />
          <p className={s.body}>
            <TextLink href="/innovation-tank">How the Innovation Tank works</TextLink>
          </p>
        </section>

        <section aria-labelledby="mentor" className={`${s.glass} flex flex-col items-start gap-4 p-6 sm:p-12`}>
          <h2 id="mentor" className={s.sectionTitle}>
            Know research? Mentor a team.
          </h2>
          <p className={`${s.body} max-w-[36rem]`}>
            A couple of hours a week. Review your team&apos;s milestones and answer their questions.
          </p>
          <ActionButton href="/mentor/apply" className="mt-2">Become a mentor</ActionButton>
        </section>
      </div>
    </PublicShell>
  );
}
