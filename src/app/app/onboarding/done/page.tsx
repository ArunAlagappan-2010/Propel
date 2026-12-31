import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { formatDay } from "@/lib/format-day";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/brand/logo";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "You're all set — Propel" };

export default async function OnboardingDonePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: enrolments } = await supabase
    .from("enrolments")
    .select("cohort_id, cohorts(name, starts_on)")
    .eq("student_id", user.id);

  const cohort = (enrolments ?? [])
    .flatMap((e) => e.cohorts ?? [])
    .sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-paper px-6 text-center">
      <Logo />
      <div className="max-w-sm">
        <h1 className="font-display text-xl font-bold text-ink">
          You&apos;re all set
        </h1>
        <p className="text-pencil mt-2 text-sm">
          {cohort
            ? `You'll join ${cohort.name}, starting ${formatDay(cohort.starts_on)}.`
            : "There's no cohort open for enrolment right now. We've saved your profile, and you'll join the next one automatically when it opens."}
        </p>
      </div>
      <Link href="/app" className={buttonVariants()}>
        Go to your home
      </Link>
    </div>
  );
}
