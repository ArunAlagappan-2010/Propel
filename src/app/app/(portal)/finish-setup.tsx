import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUnder18 } from "@/lib/validation/auth";
import { DateOfBirthForm } from "./date-of-birth-form";
import { ParentEmailForm } from "./parent-email-form";

/**
 * The next step on Home until the account is active: date of birth, then for
 * under-18s the parent's email, then waiting for their answer.
 */
export async function FinishSetup({ userId }: { userId: string }) {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("date_of_birth")
    .eq("id", userId)
    .single();

  if (!profile?.date_of_birth) {
    return (
      <Step
        title="One last thing: your date of birth"
        detail="We need it before you can join a cohort. If you're under 18, we'll ask for a parent or guardian's email next."
      >
        <DateOfBirthForm />
      </Step>
    );
  }

  // Turned 18 while waiting: this page's own guard has just activated them.
  if (!isUnder18(profile.date_of_birth)) redirect("/app/onboarding");

  // Through an RPC, not a table read: students can't read parental_consents,
  // because the row holds the parent's secret approval token.
  const { data: consent } = await supabase.rpc("get_my_consent_request").maybeSingle();

  if (!consent) {
    return (
      <Step
        title="Ask a parent or guardian to approve"
        detail="Because you're under 18, a parent or guardian needs to approve your account before you can join a cohort. We'll email them what Propel is and what data we collect, and they can approve or decline from there."
      >
        <ParentEmailForm />
      </Step>
    );
  }

  return (
    <Step
      title="Waiting on your parent or guardian"
      detail={
        <>
          We emailed <span className="font-medium break-words">{consent.parent_email}</span> asking them to
          approve your account. Once they do, reload this page and you can join a cohort. If it hasn&apos;t
          arrived, ask them to check their spam folder.
        </>
      }
    >
      <ParentEmailForm sentTo={consent.parent_email} />
    </Step>
  );
}

function Step({
  title,
  detail,
  children,
}: {
  title: string;
  detail: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label="Next step" className="flex flex-col items-start gap-3">
      <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
      <p className="max-w-2xl text-sm text-graphite">{detail}</p>
      {children}
    </section>
  );
}
