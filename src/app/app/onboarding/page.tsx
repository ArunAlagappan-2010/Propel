import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolvePostLoginDestination } from "@/lib/auth/post-login";
import { Logo } from "@/components/brand/logo";
import { OnboardingStepper } from "./onboarding-stepper";

export const metadata: Metadata = { title: "Set up your profile — Propel" };

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Also turns an 18+ account active; under-18s wait for a parent's approval.
  const destination = await resolvePostLoginDestination();
  if (destination !== "/app/onboarding") redirect(destination);

  return (
    <div className="flex min-h-screen flex-col items-center bg-paper px-6 py-12 sm:py-16">
      <Logo className="mb-10" />
      <OnboardingStepper />
    </div>
  );
}
