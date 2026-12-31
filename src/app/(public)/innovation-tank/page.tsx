import { publicPage } from "@/lib/seo";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead, PageSection } from "@/components/public/page-head";
import { StageTrail } from "@/components/public/stage-trail";
import { TANK_STAGES } from "@/components/landing/stages";
import s from "@/components/public/public.module.css";

export const metadata = publicPage({
  title: "Innovation Tank — research workshops for schools, by Propel",
  description:
    "Around four 60-minute sessions, inspired by design thinking, that take school students from a research question to a presentation in front of judges.",
  path: "/innovation-tank",
  keywords: ["research workshop for schools", "student innovation program", "design thinking for students"],
});

export default function InnovationTankPage() {
  return (
    <PublicShell>
      <PageHead title="Innovation Tank" />

      <div data-contrast-scope className="flex flex-col gap-24 px-4 pt-12 sm:gap-32 sm:px-6 sm:pt-16">
        <PageSection id="how" title="How it works">
          <div className="flex max-w-[44rem] flex-col gap-5">
            <p className={s.intro}>
              The innovation tanks conducted by us span around 4 sessions (sometimes altered based on
              school-specific needs) of approximately 60 minutes each. The sessions cover the process
              of research inquiries, knowledge acquisition, question formation, methodology
              preparation, and presentation to judges, inspired by design thinking and the design
              thinking cycle.
            </p>
            <p className={s.intro}>Check out our timeline below for further details.</p>
          </div>
        </PageSection>

        <PageSection id="timeline" title="Timeline">
          <StageTrail stages={TANK_STAGES} />
        </PageSection>

        <PageSection id="outcome" title="Outcome">
          <div className="flex max-w-[44rem] flex-col gap-5">
            <p className={s.intro}>
              Students are left with a head start on research questions and methodology designed by
              them for a topic they are passionate about, and have a presentable outcome they can
              display in science fairs, competitions or develop further. The best overall projects
              will be awarded at the end of the innovation tank program.
            </p>
            <p className={s.intro}>
              Students can then use the online Propel platform to connect with like-minded peers and
              mentors to explore these inquiries at a deeper level, and innovate solutions of their
              own to existing real-world challenges.
            </p>
          </div>
        </PageSection>

        <PageSection id="safety" title="Safe by design">
          <p className={`${s.body} max-w-[44rem]`}>
            There are no private messages on the platform. Team chat is visible to your mentor and
            Propel admins, every message has a report button, and students under 18 need a parent or
            guardian&apos;s approval before they join.
          </p>
        </PageSection>
      </div>
    </PublicShell>
  );
}
