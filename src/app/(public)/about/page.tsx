import { publicPage } from "@/lib/seo";
import Image from "next/image";
import { UserRound } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { PageHead } from "@/components/public/page-head";
import { ActionButton } from "@/components/public/action";
import s from "@/components/public/public.module.css";
import { PEOPLE, type Person } from "./people";

export const metadata = publicPage({
  title: "About us — Propel, student-led research",
  description: "Propel is a free, student-led research program for high school students. Meet the team behind it.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <PublicShell>
      <PageHead title="About us" />
      <div data-contrast-scope className="flex flex-col gap-6 px-4 pt-10 sm:gap-8 sm:px-6">
        {/* The text box above the cards: more paragraphs go here. */}
        <div className={`${s.glass} flex min-h-40 flex-col gap-4 p-6 sm:p-10`}>
          <p className={`${s.lead} max-w-[48rem]`}>
            Propel is a free, student-led research program for high school students.
          </p>
        </div>

        <ul className="flex flex-col gap-6 sm:gap-8" aria-label="The team">
          {PEOPLE.map((person, i) => (
            <PersonCard key={i} person={person} />
          ))}
        </ul>

        <div className="flex flex-col items-start gap-5 pt-16">
          <h2 className={s.sectionTitle}>Want to guide a team?</h2>
          <ActionButton href="/mentor/apply">Become a mentor</ActionButton>
        </div>
      </div>
    </PublicShell>
  );
}

function PersonCard({ person }: { person: Person | null }) {
  return (
    <li className={`${s.glass} ${s.personCard}`}>
      <div className={s.personPhoto}>
        {person?.photo ? (
          <Image src={person.photo} alt={person.name} fill sizes="34vw" className="object-cover" />
        ) : (
          <UserRound aria-hidden strokeWidth={1} className="size-14 text-pencil sm:size-24" />
        )}
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-3 p-5 sm:p-10">
        <h2 className={s.itemTitle}>{person?.name ?? "Coming soon"}</h2>
        {person?.age ? <p className={s.meta}>Age {person.age}</p> : null}
        {person ? <p className={`${s.body} max-w-[46rem]`}>{person.bio}</p> : null}
      </div>
    </li>
  );
}
