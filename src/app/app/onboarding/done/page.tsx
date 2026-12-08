import type { Metadata } from "next";
import { redirect } from "next/navigation";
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

  const { data: enrolment } = await supabase
    .from("enrolments")
    .select("cohort_id, cohorts(name, starts_on)")
    .eq("student_id", user.id)
    .maybeSingle();

  const cohort = enrolment?.cohorts as { name: string; starts_on: string } | null | undefined;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-paper px-6 text-center">
      <Logo />
      <div className="max-w-sm">
        <h1 className="font-display text-xl font-bold text-ink">
          You&apos;re all set
        </h1>
        <p className="text-pencil mt-2 text-sm">
          {cohort
            ? `You'll join ${cohort.name}, starting ${new Date(
                cohort.starts_on,
              ).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}.`
            : "There's no cohort open for enrolment right now — we've saved your profile and will email you as soon as one opens."}
        </p>
      </div>
      <Link href="/app" className={buttonVariants()}>
        Go to your home
      </Link>
    </div>
  );
}
