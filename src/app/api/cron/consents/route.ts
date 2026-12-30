import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { canSendEmail, parentConsentReminderEmail, sendEmail } from "@/lib/services/email";
import { siteUrl } from "@/lib/site-url";

const DAY = 86_400_000;

/**
 * Daily (vercel.json): keeps the promise in the parent email. One reminder
 * after 7 days, then the account and its data are deleted after 14, but never
 * sooner than 7 days after a reminder that really went out.
 */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return NextResponse.json({ ok: false }, { status: 401 });
  // Without a provider sendEmail() only logs, and a reminder nobody got must
  // never count towards deleting an account.
  if (!canSendEmail) {
    console.error("[consent-reminders] no email provider is set");
    return NextResponse.json({ ok: false, error: "no email provider" }, { status: 503 });
  }
  const supabase = createServiceClient();

  const { data: due, error } = await supabase
    .from("parental_consents")
    .select("student_id, parent_email, token, profiles(display_name)")
    .eq("status", "pending")
    .is("reminder_sent_at", null)
    .lt("created_at", new Date(Date.now() - 7 * DAY).toISOString())
    .order("created_at")
    .limit(50);
  if (error) {
    console.error("[consent-reminders]", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  let reminded = 0;
  let failed = 0;
  for (const c of due) {
    try {
      await sendEmail(
        parentConsentReminderEmail({
          parentEmail: c.parent_email,
          studentDisplayName: c.profiles?.display_name ?? "A student",
          consentUrl: `${siteUrl()}/consent/${c.token}`,
        }),
      );
      const { error: markError } = await supabase
        .from("parental_consents")
        .update({ reminder_sent_at: new Date().toISOString() })
        .eq("student_id", c.student_id)
        .eq("token", c.token);
      if (markError) throw new Error(markError.message);
      reminded++;
    } catch (e) {
      failed++;
      console.error("[consent-reminders]", e instanceof Error ? e.message : e);
    }
  }

  const { data: deleted, error: deleteError } = await supabase.rpc("delete_unanswered_consents");
  if (deleteError) console.error("[consent-expiry]", deleteError.message);
  const ok = !failed && !deleteError;
  return NextResponse.json({ ok, reminded, failed, deleted: deleted ?? 0 }, { status: ok ? 200 : 500 });
}
