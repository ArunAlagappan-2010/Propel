import type { Metadata } from "next";
import { NOT_IN_SEARCH } from "@/lib/seo";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { logOutAction } from "@/app/(auth)/actions";

export const metadata: Metadata = { title: "Application status — Propel", robots: NOT_IN_SEARCH };

export default async function MentorStatusPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/mentor/login");

  const { data: mentorProfile } = await supabase
    .from("mentor_profiles")
    .select("status")
    .eq("user_id", user.id)
    .maybeSingle();

  if (mentorProfile?.status === "approved") redirect("/mentor");

  const message =
    mentorProfile?.status === "rejected"
      ? "An admin reviewed your application and it wasn't approved this cycle."
      : "An admin is reviewing your application. We'll let you know as soon as it's approved.";

  return (
    <div className="flex min-h-screen flex-col items-center bg-paper px-6 py-16">
      <Link href="/" className="mb-10">
        <Logo />
      </Link>
      <div className="flex w-full max-w-sm flex-col gap-5 rounded-panel border border-rule bg-sheet p-6 text-center sm:p-8">
        <h1 className="font-display text-lg font-bold text-ink">Your application</h1>
        <p className="text-pencil text-sm">{message}</p>
        <form action={logOutAction}>
          <Button type="submit" variant="outline" className="w-full">
            Log out
          </Button>
        </form>
      </div>
    </div>
  );
}
