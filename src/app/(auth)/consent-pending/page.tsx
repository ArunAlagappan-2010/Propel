import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolvePostLoginDestination } from "@/lib/auth/post-login";
import { Button } from "@/components/ui/button";
import { FormFrame } from "@/components/public/form-frame";
import { requestParentConsentAction, logOutAction } from "../actions";

export const metadata: Metadata = { title: "Waiting on approval — Propel" };

export default async function ConsentPendingPage({ searchParams }: PageProps<"/consent-pending">) {
  const { send } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Through an RPC, not a table read: students have no select policy on
  // parental_consents (the row holds the parent's secret approval token), so
  // a direct read always came back empty and bounced them to parent-email.
  const { data: consent } = await supabase.rpc("get_my_consent_request").maybeSingle();

  if (!consent) redirect("/signup/parent-email");

  // Approved (e.g. the parent clicked the link on another device): don't keep
  // showing "waiting" and a Resend button — send the student on. Guarded so a
  // destination of this same page can never loop.
  if (consent.status === "approved") {
    const destination = await resolvePostLoginDestination();
    if (destination !== "/consent-pending") redirect(destination);
  }

  async function resend() {
    "use server";
    const fd = new FormData();
    fd.set("parentEmail", consent!.parent_email);
    // Redirects by itself when the email goes out; only a failure returns.
    await requestParentConsentAction(null, fd);
    redirect("/consent-pending?send=failed");
  }

  return (
    <FormFrame>
      <div className="flex flex-col gap-5 text-center">
        <h1 className="font-display text-lg font-normal tracking-tight text-ink">
          Waiting on your parent or guardian
        </h1>
        <p className="text-pencil text-sm">
          We emailed <span className="text-graphite font-medium">{consent.parent_email}</span>{" "}
          asking them to approve your Propel account. Once they do, you&apos;ll be able to
          join a cohort.
        </p>
        <p className="text-pencil text-sm">
          Already approved? Reload this page to continue.
        </p>
        {send === "failed" && (
          <p role="alert" className="text-sm font-medium text-graphite">
            We couldn&apos;t send the email. Try again in a few minutes.
          </p>
        )}
        <form action={resend}>
          <Button type="submit" variant="outline" className="w-full">
            Resend the email
          </Button>
        </form>
        <Link href="/signup/parent-email" className="text-sm text-ink underline underline-offset-2">
          Use a different email
        </Link>
        <form action={logOutAction}>
          <Button type="submit" variant="ghost" className="w-full">
            Log out
          </Button>
        </form>
      </div>
    </FormFrame>
  );
}
