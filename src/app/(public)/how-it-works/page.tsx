import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead, PageSection } from "@/components/public/page-head";
import { StageTrail } from "@/components/public/stage-trail";
import s from "@/components/public/public.module.css";

export const metadata: Metadata = {
  title: "How it works — Propel",
  description: "Small teams, a real question, a mentor, and ten weeks to a public Showcase Day.",
};

const WEEK = [
  { day: "Monday", text: "Home shows this week's milestone and your tasks." },
  { day: "Midweek", text: "Your team works together: chat, a task board, shared notes and sources." },
  { day: "Check-in day", text: "A 15–30 minute call with your team and mentor on Google Meet." },
  { day: "After the call", text: "Everyone posts three lines: what they did, what's next, where they're stuck." },
];

export default function HowItWorksPage() {
  return (
    <PublicShell>
      <PageHead
        title="How it works"
        intro="A team of 3–4 students, one real question, a mentor, ten weeks."
      />

      <div data-contrast-scope className="flex flex-col gap-24 px-4 pt-20 sm:gap-32 sm:px-6 sm:pt-28">
        <PageSection id="stages" title="Five stages">
          <StageTrail />
        </PageSection>

        <PageSection id="week" title="A normal week">
          <dl className="flex max-w-4xl flex-col gap-6">
            {WEEK.map((w) => (
              <div key={w.day} className="grid gap-1 md:grid-cols-[12rem_minmax(0,1fr)] md:items-baseline md:gap-10">
                <dt className={s.itemTitle}>{w.day}</dt>
                <dd className={`${s.body} max-w-[36rem]`}>{w.text}</dd>
              </div>
            ))}
          </dl>
        </PageSection>

        <div className="grid gap-24 md:grid-cols-2 md:gap-12">
          <PageSection id="safety" title="Safe by design">
            <p className={`${s.body} max-w-[34rem]`}>
              There are no private messages. Team chat is visible to your mentor and Propel admins,
              every message has a report button, and students under 18 need a parent or
              guardian&apos;s approval before they join.
            </p>
          </PageSection>
          <PageSection id="leave" title="What you leave with">
            <p className={`${s.body} max-w-[34rem]`}>
              A public project page, a verified certificate, and a portfolio link you can put on any
              application. Your page shows your display name only, never your school, age or photo.
            </p>
          </PageSection>
        </div>
      </div>
    </PublicShell>
  );
}
