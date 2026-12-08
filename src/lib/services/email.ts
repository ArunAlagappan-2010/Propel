import { Resend } from "resend";

/**
 * Every outbound email goes through this module so the provider can be
 * swapped later (Propel Claude Code Prompt.md §0: "sit behind …
 * emailService … so they can be swapped"). Until RESEND_API_KEY is set,
 * sends are logged instead of attempted — so local development and
 * previews without a Resend account still work end-to-end.
 */

type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export async function sendEmail(message: EmailMessage): Promise<void> {
  if (!resend) {
    console.warn(
      `[emailService] RESEND_API_KEY not set — not sending, logging instead:\n` +
        `  to: ${message.to}\n  subject: ${message.subject}`,
    );
    // In local dev, print the body too — otherwise links in it (like the
    // parent-consent approve/decline link) are lost and the flow can't be
    // finished. Never in production builds (incl. Vercel previews): the body
    // can carry single-use tokens that shouldn't sit in hosted logs.
    if (process.env.NODE_ENV === "development") {
      console.warn(`[emailService] body:\n${message.text}`);
    }
    return;
  }

  const from = process.env.RESEND_FROM_EMAIL ?? "Propel <hello@propel.app>";
  const { error } = await resend.emails.send({
    from,
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
  });

  if (error) {
    throw new Error(`emailService: Resend rejected the send — ${error.message}`);
  }
}

export function parentConsentRequestEmail({
  parentEmail,
  studentDisplayName,
  consentUrl,
}: {
  parentEmail: string;
  studentDisplayName: string;
  consentUrl: string;
}): EmailMessage {
  return {
    to: parentEmail,
    subject: `${studentDisplayName} wants to join Propel — your approval is needed`,
    text:
      `${studentDisplayName} has asked to join Propel, a free platform where students do ` +
      `real research projects together in small teams.\n\n` +
      `Because they're under 18, we need your approval before their account is activated ` +
      `and before we use any of their data. Review what Propel collects and approve or ` +
      `decline here:\n\n${consentUrl}\n\n` +
      `If you don't respond within 7 days we'll send one reminder. If there's still no ` +
      `response after 14 days, their account and data are deleted.`,
    html:
      `<p>${studentDisplayName} has asked to join Propel, a free platform where students do ` +
      `real research projects together in small teams.</p>` +
      `<p>Because they're under 18, we need your approval before their account is activated ` +
      `and before we use any of their data.</p>` +
      `<p><a href="${consentUrl}">Review and respond to this request</a></p>` +
      `<p>If you don't respond within 7 days we'll send one reminder. If there's still no ` +
      `response after 14 days, their account and data are deleted.</p>`,
  };
}

export function parentConsentReminderEmail({
  parentEmail,
  studentDisplayName,
  consentUrl,
}: {
  parentEmail: string;
  studentDisplayName: string;
  consentUrl: string;
}): EmailMessage {
  return {
    to: parentEmail,
    subject: `Reminder: ${studentDisplayName} is still waiting for your approval`,
    text:
      `Just a reminder — ${studentDisplayName}'s Propel account is still waiting on your ` +
      `approval. Respond within 7 more days or their account and data will be deleted.\n\n${consentUrl}`,
    html:
      `<p>Just a reminder — ${studentDisplayName}'s Propel account is still waiting on your ` +
      `approval. Respond within 7 more days or their account and data will be deleted.</p>` +
      `<p><a href="${consentUrl}">Review and respond to this request</a></p>`,
  };
}
